const BASE_URL = 'http://localhost:5000/api';

async function test() {
  const email = 'principalpatepur@gmail.com';
  const password = 'Principal@123';
  
  try {
    console.log('Logging in...');
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    
    if (!loginRes.ok) {
      const errText = await loginRes.text();
      throw new Error(`Login failed (${loginRes.status}): ${errText}`);
    }
    
    const loginData = await loginRes.json();
    const token = loginData.token;
    console.log('Logged in successfully!');
    
    // Create notice with 'Parents'
    console.log("Creating notice for 'Parents'...");
    const noticeRes = await fetch(`${BASE_URL}/notices`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        title: 'Important Notice for Parents',
        body: 'Please review the attendance records.',
        priority: 'info',
        audience: 'Parents'
      })
    });
    
    console.log('Status (Parents):', noticeRes.status);
    console.log('Data (Parents):', await noticeRes.json());
    
    // Create notice with 'All'
    console.log("Creating notice for 'All'...");
    const noticeResAll = await fetch(`${BASE_URL}/notices`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        title: 'Important Notice for Everyone',
        body: 'Welcome to the school notice board.',
        priority: 'info',
        audience: 'All'
      })
    });
    
    console.log('Status (All):', noticeResAll.status);
    console.log('Data (All):', await noticeResAll.json());
    
  } catch (err) {
    console.error('Error:', err.message);
  }
}

test();
