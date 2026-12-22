// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {TrueInkToken} from "./TrueInkToken.sol";

/// @title TrueInkFactory
/// @notice Deploys TrueInkToken contracts and records each launch.
///         The factory never holds tokens, never takes a fee, and has no owner.
contract TrueInkFactory {
    string public constant proofTag = "TrueInkFactory/1";

    address[] public allTokens;
    mapping(address => address) public creatorOf;
    mapping(address => bool) public isLaunch;

    event TokenLaunched(
        address indexed token,
        address indexed creator,
        string name,
        string symbol,
        uint256 totalSupply,
        bytes32 manifestHash
    );

    function launchCount() external view returns (uint256) {
        return allTokens.length;
    }

    function createToken(
        string calldata name_,
        string calldata symbol_,
        uint256 totalSupply_,
        uint16 maxWalletBps_,
        uint32 antiSnipeBlocks_,
        uint32 lpLockDays_,
        bytes32 manifestHash_,
        string calldata manifestURI_,
        bool renounceAtLaunch_
    ) external returns (address token) {
        TrueInkToken deployed = new TrueInkToken(
            name_,
            symbol_,
            totalSupply_,
            msg.sender,
            maxWalletBps_,
            antiSnipeBlocks_,
            lpLockDays_,
            manifestHash_,
            manifestURI_,
            renounceAtLaunch_
        );
        token = address(deployed);
        allTokens.push(token);
        creatorOf[token] = msg.sender;
        isLaunch[token] = true;
        emit TokenLaunched(token, msg.sender, name_, symbol_, totalSupply_, manifestHash_);
    }
}
