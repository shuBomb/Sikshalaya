const { NodeSSH } = require('node-ssh');
const ssh = new NodeSSH();

async function syncDb() {
  try {
    console.log("Connecting to live server...");
    await ssh.connect({ host: "168.144.121.95", username: "root", password: "InuruM@2612i" });

    console.log("Creating leave_applications table on LIVE MYSQL database...");
    
    // Command to sync LeaveApplication table, requiring dotenv first!
    const cmd = `node -e "require('dotenv').config(); const db = require('./models'); db.LeaveApplication.sync({force: false}).then(() => console.log('Table successfully created!')).catch(console.error).finally(() => process.exit(0));"`;
    
    const result = await ssh.execCommand(`cd /var/www/shikshalaya-server && ${cmd}`);
    
    console.log("Server Output:");
    console.log(result.stdout);
    if (result.stderr) console.error(result.stderr);
    
    ssh.dispose();
  } catch (err) {
    console.error(err);
    if(ssh) ssh.dispose();
  }
}

syncDb();
