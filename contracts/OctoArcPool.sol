// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20 {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function transfer(address to, uint256 amount) external returns (bool);
    function balanceOf(address) external view returns (uint256);
}

/// @title OctoArcPool — zero-fee USDC/EURC AMM on Arc Testnet
/// @notice USDC is Arc's NATIVE gas coin (sent via msg.value). EURC is a standard ERC20.
///         LP shares are tracked internally (no ERC20 token is minted).
contract OctoArcPool {
    address public immutable eurc;
    address public constant USDC_SENTINEL = address(0); // native; no ERC20 contract to reference

    uint256 public usdcReserve;   // in native wei (18 decimals on Arc)
    uint256 public eurcReserve;   // EURC ERC20 units
    uint256 public totalShares;

    mapping(address => uint256) public sharesOf;
    /// @notice timestamp of the user's current liquidity streak (0 once shares hit 0)
    mapping(address => uint256) public firstAddAt;

    event LiquidityAdded(address indexed user, uint256 usdcAmt, uint256 eurcAmt, uint256 sharesMinted, uint256 timestamp);
    event LiquidityRemoved(address indexed user, uint256 usdcAmt, uint256 eurcAmt, uint256 sharesBurned, uint256 timestamp);
    /// @param usdcIn true → user sent USDC (native), received EURC; false → user sent EURC, received USDC
    event Swap(address indexed user, bool indexed usdcIn, uint256 amountIn, uint256 amountOut, uint256 timestamp);

    constructor(address _eurc) {
        require(_eurc != address(0), "bad eurc");
        eurc = _eurc;
    }

    receive() external payable {} // allow direct sends; reserves updated only via addLiquidity/swap

    function _sqrt(uint256 x) internal pure returns (uint256 y) {
        if (x == 0) return 0;
        uint256 z = (x + 1) / 2;
        y = x;
        while (z < y) { y = z; z = (x / z + z) / 2; }
    }

    function _min(uint256 a, uint256 b) internal pure returns (uint256) { return a < b ? a : b; }

    /// @notice Add liquidity. Send USDC as msg.value; contract pulls eurcAmt via transferFrom.
    function addLiquidity(uint256 eurcAmt) external payable returns (uint256 shares) {
        uint256 usdcAmt = msg.value;
        require(usdcAmt > 0 && eurcAmt > 0, "amounts");

        if (totalShares == 0) {
            shares = _sqrt(usdcAmt * eurcAmt);
        } else {
            shares = _min((usdcAmt * totalShares) / usdcReserve, (eurcAmt * totalShares) / eurcReserve);
        }
        require(shares > 0, "shares=0");

        require(IERC20(eurc).transferFrom(msg.sender, address(this), eurcAmt), "eurc xfer");

        usdcReserve += usdcAmt;
        eurcReserve += eurcAmt;
        if (sharesOf[msg.sender] == 0) firstAddAt[msg.sender] = block.timestamp;
        sharesOf[msg.sender] += shares;
        totalShares += shares;

        emit LiquidityAdded(msg.sender, usdcAmt, eurcAmt, shares, block.timestamp);
    }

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

    /// @dev Quote — view helper. For USDC-in pass amountIn via the argument.
    function quote(bool usdcIn, uint256 amountIn) public view returns (uint256 amountOut) {
        (uint256 inR, uint256 outR) = usdcIn ? (usdcReserve, eurcReserve) : (eurcReserve, usdcReserve);
        require(inR > 0 && outR > 0, "empty");
        // x*y=k, zero fee: dy = y*dx/(x+dx)
        amountOut = (outR * amountIn) / (inR + amountIn);
    }

    /// @notice Swap USDC (native) → EURC. Send USDC as msg.value.
    function swapUSDCForEURC(uint256 minOut) external payable returns (uint256 amountOut) {
        uint256 amountIn = msg.value;
        require(amountIn > 0, "amount");
        amountOut = quote(true, amountIn);
        require(amountOut >= minOut, "slippage");
        usdcReserve += amountIn;
        eurcReserve -= amountOut;
        require(IERC20(eurc).transfer(msg.sender, amountOut), "eurc out");
        emit Swap(msg.sender, true, amountIn, amountOut, block.timestamp);
    }

    /// @notice Swap EURC → USDC (native). Approve first.
    function swapEURCForUSDC(uint256 amountIn, uint256 minOut) external returns (uint256 amountOut) {
        require(amountIn > 0, "amount");
        amountOut = quote(false, amountIn);
        require(amountOut >= minOut, "slippage");
        require(IERC20(eurc).transferFrom(msg.sender, address(this), amountIn), "eurc in");
        eurcReserve += amountIn;
        usdcReserve -= amountOut;
        (bool ok, ) = payable(msg.sender).call{value: amountOut}("");
        require(ok, "usdc out");
        emit Swap(msg.sender, false, amountIn, amountOut, block.timestamp);
    }

    function getReserves() external view returns (uint256, uint256) {
        return (usdcReserve, eurcReserve);
    }
}
