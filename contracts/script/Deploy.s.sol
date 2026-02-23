// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/InvoiceToken.sol";

contract DeployInvoiceToken is Script {
    function run() external {
        // Default to address(0) for Anvil; set FORWARDER env var for Sepolia
        address forwarder = vm.envOr("FORWARDER", address(0));

        vm.startBroadcast();

        InvoiceToken token = new InvoiceToken(forwarder);

        vm.stopBroadcast();

        console.log("InvoiceToken deployed at:", address(token));
        console.log("Forwarder:", forwarder);
        console.log("Next Invoice ID:", token.nextInvoiceId());
    }
}
