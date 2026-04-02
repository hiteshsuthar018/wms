// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title UptimeMonitor
 * @dev Handles ETH deposits from clients and reward distribution to workers.
 *      Backend batches rewards and calls distributeReward() in bulk.
 */
contract UptimeMonitor {
    address public owner;

    // Client deposits: clientAddress => websiteId => balance (in wei)
    mapping(address => mapping(uint256 => uint256)) public clientBalances;

    // Worker earned rewards (before claim): workerAddress => amount in wei
    mapping(address => uint256) public workerBalances;

    // Total deposited by all clients
    uint256 public totalDeposited;

    // --- Events ---
    event Deposited(address indexed client, uint256 indexed websiteId, uint256 amount);
    event RewardDistributed(address indexed worker, uint256 amount);
    event RewardClaimed(address indexed worker, uint256 amount);
    event Withdrawn(address indexed client, uint256 indexed websiteId, uint256 amount);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not authorized");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    /**
     * @dev Client deposits ETH for a specific website (by ID).
     *      websiteId is the DB primary key from the backend.
     */
    function deposit(uint256 websiteId) external payable {
        require(msg.value > 0, "Must deposit ETH");
        clientBalances[msg.sender][websiteId] += msg.value;
        totalDeposited += msg.value;
        emit Deposited(msg.sender, websiteId, msg.value);
    }

    /**
     * @dev Backend (owner) distributes reward to a worker.
     *      Called in batches after validating pings.
     */
    function distributeReward(address worker, uint256 amount) external onlyOwner {
        require(worker != address(0), "Invalid worker");
        require(amount > 0, "Amount must be > 0");
        require(address(this).balance >= amount, "Insufficient contract balance");
        workerBalances[worker] += amount;
        emit RewardDistributed(worker, amount);
    }

    /**
     * @dev Worker claims their accumulated rewards.
     */
    function claimRewards() external {
        uint256 amount = workerBalances[msg.sender];
        require(amount > 0, "No rewards to claim");
        workerBalances[msg.sender] = 0;
        (bool sent, ) = payable(msg.sender).call{value: amount}("");
        require(sent, "ETH transfer failed");
        emit RewardClaimed(msg.sender, amount);
    }

    /**
     * @dev Client withdraws remaining balance for a website.
     */
    function withdraw(uint256 websiteId, uint256 amount) external {
        require(clientBalances[msg.sender][websiteId] >= amount, "Insufficient balance");
        clientBalances[msg.sender][websiteId] -= amount;
        (bool sent, ) = payable(msg.sender).call{value: amount}("");
        require(sent, "ETH transfer failed");
        emit Withdrawn(msg.sender, websiteId, amount);
    }

    /**
     * @dev Get contract ETH balance.
     */
    function getContractBalance() external view returns (uint256) {
        return address(this).balance;
    }

    /**
     * @dev Emergency: owner can fund contract for rewards.
     */
    receive() external payable {
        totalDeposited += msg.value;
    }
}
