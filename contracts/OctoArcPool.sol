// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20 {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function transfer(address to, uint256 amount) external returns (bool);
    function balanceOf(address) external view returns (uint256);
}

/// @title OctoArcPool — FIXED-RATE USDC/EURC pool on Arc Testnet
/// @notice Price is constant: 1 USDC = 0.95 EURC. Swaps consume inventory at this
///         fixed rate; no x*y=k drift. Pool reserves shift as swaps net out, but
///         displayed price never moves. Treasury or LPs rebalance over time.
///         USDC = native (18 decimals via msg.value); EURC = ERC-20 (6 decimals).
contract OctoArcPool {
    address public immutable eurc;

    // Fixed rate: 1 USDC = 0.95 EURC. Decimal scale: USDC has 18 (native wei),
    // EURC has 6, so EURC = USDC * 95 / 100 / 1e12.
    uint256 public constant RATE_NUM = 95;
    uint256 public constant RATE_DEN = 100;
    uint256 public constant DECIMAL_DIFF = 1e12; // 10^(18-6)

    uint256 public usdcReserve;   // 18-decimal native wei
    uint256 public eurcReserve;   // 6-decimal EURC base units
    uint256 public totalShares;   // 18-decimal-scaled (= USDC contributed by LP)

    mapping(address => uint256) public sharesOf;
    mapping(address => uint256) public firstAddAt;

    event LiquidityAdded(address indexed user, uint256 usdcAmt, uint256 eurcAmt, uint256 sharesMinted, uint256 timestamp);
    event LiquidityRemoved(address indexed user, uint256 usdcAmt, uint256 eurcAmt, uint256 sharesBurned, uint256 timestamp);
    event Swap(address indexed user, bool indexed usdcIn, uint256 amountIn, uint256 amountOut, uint256 timestamp);

    constructor(address _eurc) {
        require(_eurc != address(0), "bad eurc");
        eurc = _eurc;
    }

    receive() external payable {}

    // ── Quoting (constant rate) ──────────────────────────────────────────────

    function quoteUsdcToEurc(uint256 usdcIn) public pure returns (uint256) {
        return (usdcIn * RATE_NUM) / (RATE_DEN * DECIMAL_DIFF);
    }

    function quoteEurcToUsdc(uint256 eurcIn) public pure returns (uint256) {
        return (eurcIn * RATE_DEN * DECIMAL_DIFF) / RATE_NUM;
    }

    /// @notice Same shape as the previous AMM's quote() so the frontend ABI
    ///         doesn't have to change shape: bool usdcIn, uint256 amountIn.
    function quote(bool usdcIn, uint256 amountIn) public pure returns (uint256) {
        return usdcIn ? quoteUsdcToEurc(amountIn) : quoteEurcToUsdc(amountIn);
    }

    // ── Swaps ───────────────────────────────────────────────────────────────

    function swapUSDCForEURC(uint256 minOut) external payable returns (uint256 amountOut) {
        require(msg.value > 0, "amount");
        amountOut = quoteUsdcToEurc(msg.value);
        require(amountOut >= minOut, "slippage");
        require(amountOut <= eurcReserve, "insufficient EURC liquidity");
        usdcReserve += msg.value;
        eurcReserve -= amountOut;
        require(IERC20(eurc).transfer(msg.sender, amountOut), "eurc out");
        emit Swap(msg.sender, true, msg.value, amountOut, block.timestamp);
    }

    function swapEURCForUSDC(uint256 amountIn, uint256 minOut) external returns (uint256 amountOut) {
        require(amountIn > 0, "amount");
        amountOut = quoteEurcToUsdc(amountIn);
        require(amountOut >= minOut, "slippage");
        require(amountOut <= usdcReserve, "insufficient USDC liquidity");
        require(IERC20(eurc).transferFrom(msg.sender, address(this), amountIn), "eurc in");
        eurcReserve += amountIn;
        usdcReserve -= amountOut;
        (bool ok, ) = payable(msg.sender).call{value: amountOut}("");
        require(ok, "usdc out");
        emit Swap(msg.sender, false, amountIn, amountOut, block.timestamp);
    }

    // ── Liquidity ───────────────────────────────────────────────────────────

    /// @notice Adds liquidity at the fixed rate. Caller passes max-desired USDC
    ///         (msg.value) and max-desired EURC; contract pulls whichever side
    ///         is the smaller match and refunds the excess USDC.
    function addLiquidity(uint256 eurcAmtDesired) external payable returns (
        uint256 usdcUsed,
        uint256 eurcUsed,
        uint256 shares
    ) {
        uint256 usdcAmtDesired = msg.value;
        require(usdcAmtDesired > 0 && eurcAmtDesired > 0, "amounts");

        uint256 eurcAtRate = quoteUsdcToEurc(usdcAmtDesired);
        if (eurcAtRate <= eurcAmtDesired) {
            usdcUsed = usdcAmtDesired;
            eurcUsed = eurcAtRate;
        } else {
            usdcUsed = quoteEurcToUsdc(eurcAmtDesired);
            require(usdcUsed <= usdcAmtDesired, "math");
            eurcUsed = eurcAmtDesired;
        }
        // Shares = USDC value contributed (18-decimal). Simple, monotonic.
        shares = usdcUsed;
        require(shares > 0, "shares=0");

        require(IERC20(eurc).transferFrom(msg.sender, address(this), eurcUsed), "eurc xfer");

        uint256 refund = usdcAmtDesired - usdcUsed;
        if (refund > 0) {
            (bool ok, ) = payable(msg.sender).call{value: refund}("");
            require(ok, "refund");
        }

        usdcReserve += usdcUsed;
        eurcReserve += eurcUsed;
        if (sharesOf[msg.sender] == 0) firstAddAt[msg.sender] = block.timestamp;
        sharesOf[msg.sender] += shares;
        totalShares += shares;

        emit LiquidityAdded(msg.sender, usdcUsed, eurcUsed, shares, block.timestamp);
    }

    /// @notice Burns shares for pro-rata of CURRENT reserves. After many swaps
    ///         the pool's USDC:EURC composition will diverge from the rate, so
    ///         LPs receive whatever inventory is currently in the pool.
    function removeLiquidity(uint256 sharesBurn) external returns (uint256 usdcOut, uint256 eurcOut) {
        require(sharesBurn > 0 && sharesBurn <= sharesOf[msg.sender], "shares");
        usdcOut = (sharesBurn * usdcReserve) / totalShares;
        eurcOut = (sharesBurn * eurcReserve) / totalShares;
        sharesOf[msg.sender] -= sharesBurn;
        totalShares -= sharesBurn;
        usdcReserve -= usdcOut;
        eurcReserve -= eurcOut;
        if (sharesOf[msg.sender] == 0) firstAddAt[msg.sender] = 0;
        require(IERC20(eurc).transfer(msg.sender, eurcOut), "eurc xfer");
        (bool ok, ) = payable(msg.sender).call{value: usdcOut}("");
        require(ok, "usdc xfer");
        emit LiquidityRemoved(msg.sender, usdcOut, eurcOut, sharesBurn, block.timestamp);
    }

    function getReserves() external view returns (uint256, uint256) {
        return (usdcReserve, eurcReserve);
    }
}
