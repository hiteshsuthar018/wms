const { ethers } = require('hardhat');
const fs = require('fs');
const path = require('path');

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log('Deploying with account:', deployer.address);
  console.log('Account balance:', ethers.formatEther(await ethers.provider.getBalance(deployer.address)), 'ETH');

  const UptimeMonitor = await ethers.getContractFactory('UptimeMonitor');
  const contract = await UptimeMonitor.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log('\n✅ UptimeMonitor deployed to:', address);

  // Update backend .env with contract address
  const envPath = path.join(__dirname, '../../backend/.env');
  if (fs.existsSync(envPath)) {
    let envContent = fs.readFileSync(envPath, 'utf8');
    if (envContent.includes('CONTRACT_ADDRESS=')) {
      envContent = envContent.replace(/CONTRACT_ADDRESS=.*/, `CONTRACT_ADDRESS=${address}`);
    } else {
      envContent += `\nCONTRACT_ADDRESS=${address}`;
    }
    fs.writeFileSync(envPath, envContent);
    console.log('✅ Updated backend/.env with CONTRACT_ADDRESS');
  }

  // Update frontend .env
  const frontendEnvPath = path.join(__dirname, '../../frontend/.env.local');
  if (fs.existsSync(frontendEnvPath)) {
    let envContent = fs.readFileSync(frontendEnvPath, 'utf8');
    if (envContent.includes('NEXT_PUBLIC_CONTRACT_ADDRESS=')) {
      envContent = envContent.replace(/NEXT_PUBLIC_CONTRACT_ADDRESS=.*/, `NEXT_PUBLIC_CONTRACT_ADDRESS=${address}`);
    } else {
      envContent += `\nNEXT_PUBLIC_CONTRACT_ADDRESS=${address}`;
    }
    fs.writeFileSync(frontendEnvPath, envContent);
    console.log('✅ Updated frontend/.env.local with NEXT_PUBLIC_CONTRACT_ADDRESS');
  }

  console.log('\n📋 Next steps:');
  console.log('1. Copy the contract address above');
  console.log('2. Add it to backend/.env as CONTRACT_ADDRESS=<address>');
  console.log('3. Add it to frontend/.env.local as NEXT_PUBLIC_CONTRACT_ADDRESS=<address>');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
