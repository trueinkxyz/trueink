// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title TrueInkToken
/// @notice Fixed-supply ERC-20 for a fair launch. The entire supply is minted once,
///         in the constructor, to the launcher. Supply cannot be increased later,
///         and transfers cannot be frozen, taxed, or seized.
/// @dev Guardrails that remain after deployment:
///      - optional max-wallet cap, enforced on buys once a liquidity pair is set
///      - optional anti-snipe window, during which only the launcher can move tokens
///      - owner may set the liquidity pair once, then renounce ownership
///      The declared LP lock duration is a public commitment recorded on-chain.
///      This contract does not custody or lock liquidity.
contract TrueInkToken {
    string public constant proofTag = "TrueInkToken/1";

    string public name;
    string public symbol;
    uint8 public constant decimals = 18;
    uint256 public immutable totalSupply;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    address public owner;
    address public immutable launcher;
    address public liquidityPair;
    bool public pairLocked;

    uint16 public immutable maxWalletBps;
    uint32 public immutable antiSnipeBlocks;
    uint32 public immutable lpLockDays;
    uint256 public immutable launchBlock;
    bytes32 public immutable manifestHash;
    string public manifestURI;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event OwnershipRenounced(address indexed previousOwner);
    event LiquidityPairSet(address indexed pair);

    error ZeroAddress();
    error ZeroSupply();
    error InvalidMaxWallet();
    error AntiSnipeTooLong();
    error LockTooLong();
    error ManifestTooLong();
    error InvalidName();
    error NotOwner();
    error PairAlreadySet();
    error PairNotContract();
    error AntiSnipeActive();
    error MaxWalletExceeded();
    error InsufficientBalance();
    error InsufficientAllowance();

    constructor(
        string memory name_,
        string memory symbol_,
        uint256 totalSupply_,
        address recipient_,
        uint16 maxWalletBps_,
        uint32 antiSnipeBlocks_,
        uint32 lpLockDays_,
        bytes32 manifestHash_,
        string memory manifestURI_,
        bool renounceAtLaunch_
    ) {
        if (recipient_ == address(0)) revert ZeroAddress();
        if (totalSupply_ == 0) revert ZeroSupply();
        if (maxWalletBps_ != 0 && (maxWalletBps_ < 10 || maxWalletBps_ > 10_000)) {
            revert InvalidMaxWallet();
        }
        if (antiSnipeBlocks_ > 1_000_000) revert AntiSnipeTooLong();
        if (lpLockDays_ > 3650) revert LockTooLong();
        if (bytes(manifestURI_).length > 200) revert ManifestTooLong();
        if (bytes(name_).length == 0 || bytes(name_).length > 64) revert InvalidName();
        if (bytes(symbol_).length == 0 || bytes(symbol_).length > 16) revert InvalidName();

        name = name_;
        symbol = symbol_;
        totalSupply = totalSupply_;
        launcher = recipient_;
        owner = renounceAtLaunch_ ? address(0) : recipient_;
        maxWalletBps = maxWalletBps_;
        antiSnipeBlocks = antiSnipeBlocks_;
        lpLockDays = lpLockDays_;
        launchBlock = block.number;
        manifestHash = manifestHash_;
        manifestURI = manifestURI_;

        balanceOf[recipient_] = totalSupply_;
        emit Transfer(address(0), recipient_, totalSupply_);
        if (renounceAtLaunch_) emit OwnershipRenounced(recipient_);
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    /// @notice Record the AMM pair once. The pair is exempt from the max-wallet cap
    ///         so liquidity can be added. Buys from the pair are capped.
    function setLiquidityPair(address pair) external onlyOwner {
        if (pairLocked) revert PairAlreadySet();
        if (pair == address(0)) revert ZeroAddress();
        if (pair.code.length == 0) revert PairNotContract();
        liquidityPair = pair;
        pairLocked = true;
        emit LiquidityPairSet(pair);
    }

    function renounceOwnership() external onlyOwner {
        emit OwnershipRenounced(owner);
        owner = address(0);
    }

    function tradingOpensAtBlock() external view returns (uint256) {
        return launchBlock + antiSnipeBlocks;
    }

    function maxWalletAmount() public view returns (uint256) {
        if (maxWalletBps == 0) return type(uint256).max;
        return (totalSupply * maxWalletBps) / 10_000;
    }

    function approve(address spender, uint256 value) external returns (bool) {
        if (spender == address(0)) revert ZeroAddress();
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transfer(address to, uint256 value) external returns (bool) {
        _transfer(msg.sender, to, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) {
            if (allowed < value) revert InsufficientAllowance();
            allowance[from][msg.sender] = allowed - value;
        }
        _transfer(from, to, value);
        return true;
    }

    function _transfer(address from, address to, uint256 value) internal {
        if (to == address(0)) revert ZeroAddress();
        if (block.number < launchBlock + antiSnipeBlocks && from != launcher) {
            revert AntiSnipeActive();
        }

        uint256 bal = balanceOf[from];
        if (bal < value) revert InsufficientBalance();
        unchecked {
            balanceOf[from] = bal - value;
        }
        balanceOf[to] += value;

        if (maxWalletBps != 0 && !_exempt(to)) {
            bool enforce = liquidityPair == address(0) || from == liquidityPair;
            if (enforce && balanceOf[to] > maxWalletAmount()) revert MaxWalletExceeded();
        }

        emit Transfer(from, to, value);
    }

    function _exempt(address account) internal view returns (bool) {
        return account == launcher || account == owner || account == liquidityPair;
    }
}
