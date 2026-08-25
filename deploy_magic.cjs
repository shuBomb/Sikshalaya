const { NodeSSH } = require('node-ssh');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ssh = new NodeSSH();

const HOST = "168.144.121.95";
const USER = "root";
const PASS = "InuruM@2612i";

const BASE_DIR = __dirname;
const LOCAL_SERVER_DIR = path.join(BASE_DIR, "server");
const LOCAL_DIST_DIR = path.join(BASE_DIR, "dist");

const REMOTE_SERVER_DIR = "/var/www/shikshalaya-server";
const REMOTE_FRONT_DIR = "/var/www/shikshalaya-frontend";

async function runDeploy() {
  try {
    console.log("=== Packaging Server ===");
    // Create server tarball skipping node_modules using git archive or tar
    // Since Windows tar might not support all ignore flags easily, we'll just use tar with exclusions
    const tarCmd = `tar.exe -czf server_deploy.tar.gz --exclude="node_modules" --exclude="public" --exclude=".env" --exclude="dev.sqlite" -C server .`;
    execSync(tarCmd, { stdio: 'inherit', cwd: BASE_DIR });
    
    console.log("=== Packaging Frontend ===");
    const tarDistCmd = `tar.exe -czf dist_deploy.tar.gz -C dist .`;
    execSync(tarDistCmd, { stdio: 'inherit', cwd: BASE_DIR });
    
    console.log("=== Connecting to Server ===");
    await ssh.connect({
      host: HOST,
      username: USER,
      password: PASS,
    });
    
    console.log("=== Uploading files ===");
    await ssh.putFile(path.join(BASE_DIR, 'server_deploy.tar.gz'), '/tmp/server_deploy.tar.gz');
    await ssh.putFile(path.join(BASE_DIR, 'dist_deploy.tar.gz'), '/tmp/dist_deploy.tar.gz');
    
    console.log("=== Extracting Backend ===");
    await ssh.execCommand(`tar -xzf /tmp/server_deploy.tar.gz -C ${REMOTE_SERVER_DIR}`);
    await ssh.execCommand(`cd ${REMOTE_SERVER_DIR} && npm install --production`);
    
    console.log("=== Extracting Frontend ===");
    await ssh.execCommand(`rm -rf ${REMOTE_FRONT_DIR}/*`);
    await ssh.execCommand(`tar -xzf /tmp/dist_deploy.tar.gz -C ${REMOTE_FRONT_DIR}`);
    
    console.log("=== Restarting Server ===");
    const { stdout, stderr } = await ssh.execCommand(`pm2 restart shikshalaya-api`);
    console.log(stdout);
    if(stderr) console.error(stderr);
    
    console.log("=== Cleaning up ===");
    await ssh.execCommand(`rm /tmp/server_deploy.tar.gz /tmp/dist_deploy.tar.gz`);
    ssh.dispose();
    
    fs.unlinkSync(path.join(BASE_DIR, 'server_deploy.tar.gz'));
    fs.unlinkSync(path.join(BASE_DIR, 'dist_deploy.tar.gz'));
    
    console.log("=== DEPLOYMENT SUCCESSFUL! ===");
  } catch (error) {
    console.error("DEPLOYMENT FAILED:", error);
    ssh.dispose();
  }
}

runDeploy();
