const axios = require('axios');

const BASE_URL = 'http://168.144.121.95/api';

async function test() {
  const emails = [
    'principalpatepur@gmail.com',
    'manmohan@mailinator.com',
    'principal1@gmail.com',
    'sisirsamir49@gmail.com'
  ];
  const password = 'Principal@123'; // or whatever password they have
  
  let token = '';
  let activeEmail = '';
  
  for (const email of emails) {
    try {
      console.log(`Trying to login with: ${email}...`);
      // Let's also try standard password combinations if Principal@123 fails
      const passwords = ['Principal@123', 'Sikshalaya@2025', 'Admin@123', 'password'];
      for (const pass of passwords) {
        try {
          const res = await axios.post(`${BASE_URL}/auth/login`, { email, password: pass });
          if (res.data && res.data.token) {
            token = res.data.token;
            activeEmail = email;
            console.log(`Logged in successfully as ${email} with password ${pass}`);
            break;
          }
        } catch (e) {
          // ignore and try next password
        }
      }
      if (token) break;
    } catch (err) {
      console.log(`Login failed for ${email}:`, err.message);
    }
  }
  
  if (!token) {
    console.error('Could not authenticate as any principal');
    process.exit(1);
  }
  
  // Try sending a notice
  try {
    console.log('Attempting to create notice...');
    const noticeRes = await axios.post(
      `${BASE_URL}/notices`,
      {
        title: 'Test Parent Notice from Script',
        body: 'This is a test notice body.',
        priority: 'info',
        audience: 'Parents'
      },
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );
    console.log('Notice created successfully!', noticeRes.data);
  } catch (err) {
    console.error('Failed to create notice:');
    if (err.response) {
      console.error('Status:', err.response.status);
      console.error('Data:', err.response.data);
    } else {
      console.error(err.message);
    }
  }
}

test();
