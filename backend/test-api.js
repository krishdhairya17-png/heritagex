require('dotenv').config();

const BASE_URL = `http://localhost:${process.env.PORT || 3000}`;

async function runTests() {
  console.log(`\n==================================================`);
  console.log(`    🚂 HeritageX Backend Comprehensive Test Suite`);
  console.log(`    Target: ${BASE_URL}`);
  console.log(`==================================================\n`);

  let authToken = null;
  let createdCoachId = null;
  let createdInspectionId = null;
  let passedCount = 0;
  let failedCount = 0;

  async function testStep(name, fn) {
    try { 
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passedCount++;
    } catch (err) {
      console.log(`  ❌ FAIL: ${name}`);
      console.log(`     Error: ${err.message}\n`);
      failedCount++;
    }
  }

  // 1. Health check
  await testStep('1. Server Health Check (GET /)', async () => {
    const res = await fetch(`${BASE_URL}/`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = await res.json();
    if (!data.message) throw new Error('Invalid response');
  });

  // 2. Authentication Login
  await testStep('2. Employee / SSE Login (POST /api/auth/login)', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'SSE-CW-101',
        password: 'password123'
      })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(`Status ${res.status}: ${err.error || 'Login failed'}`);
    }
    const data = await res.json();
    if (!data.token) throw new Error('No token returned');
    authToken = data.token;
  });

  // 3. Auth Profile
  await testStep('3. Authenticated Profile (GET /api/auth/me)', async () => {
    if (!authToken) throw new Error('Skipped: No auth token (Step 2 Login failed)');
    const res = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = await res.json();
    if (data.employee.employee_id !== 'SSE-CW-101') throw new Error('Incorrect employee ID');
  });

  // 4. SSE Section Dashboard
  await testStep('4. SSE Section Dashboard (GET /api/employee/dashboard)', async () => {
    if (!authToken) throw new Error('Skipped: No auth token (Step 2 Login failed)');
    const res = await fetch(`${BASE_URL}/api/employee/dashboard`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = await res.json();
    if (!data.section || !data.stats) throw new Error('Missing section stats');
  });

  // 5. OTP Authentication Request
  await testStep('5. Request Login OTP (POST /api/auth/send-otp)', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'amit.elec@heritagex.rail' })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(`Status ${res.status}: ${err.error || 'Failed to send OTP'}`);
    }
    const data = await res.json();
    if (!data.message) throw new Error('Expected message in OTP response');
  });

  // 6. Coaches List
  await testStep('6. Fetch All Coaches (GET /api/coaches)', async () => {
    const res = await fetch(`${BASE_URL}/api/coaches`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('Expected array of coaches');
  });

  // 7. Fleet Availability
  await testStep('7. Fleet Availability View (GET /api/coaches/availability)', async () => {
    const res = await fetch(`${BASE_URL}/api/coaches/availability`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('Expected array of availability');
  });

  // 8. Register a New Coach
  await testStep('8. Register New Coach (POST /api/coaches)', async () => {
    const testCoachNumber = `TEST-${Date.now().toString().slice(-4)}`;
    if (!authToken) throw new Error('Skipped: No auth token (Step 2 Login failed)');
    const unauth = await fetch(`${BASE_URL}/api/coaches`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    if (unauth.status !== 401) throw new Error(`POST without a token should be 401, got ${unauth.status}`);
    const res = await fetch(`${BASE_URL}/api/coaches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({
        coach_number: testCoachNumber,
        coach_type: 'Heritage Inspection Car',
        built_year: 1960,
        current_section: 'Carriage & Wagon'
      })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(`Status ${res.status}: ${err.error || 'Failed'}`);
    }
    const data = await res.json();
    createdCoachId = data.coachId;
  });

  // 9. POH Checklist Templates
  await testStep('9. POH Master Checklist Templates (GET /api/poh/templates)', async () => {
    const res = await fetch(`${BASE_URL}/api/poh/templates`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = await res.json();
    if (!data.categories || data.total_items === 0) throw new Error('No template items loaded');
  });

  // 10. Submit POH Inspection
  await testStep('10. Submit POH Inspection (POST /api/poh/inspections)', async () => {
    const targetCoach = createdCoachId || 1;
    const res = await fetch(`${BASE_URL}/api/poh/inspections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({
        coach_id: targetCoach,
        workshop_bay: 'Pit Line Bay-1',
        inspection_type: 'POH',
        overall_verdict: 'Attention Required',
        status: 'Submitted',
        checklist_results: [
          { template_id: 1, component: 'Window Frames & Glass', status: 'Fail', remarks: 'Cracked glass' },
          { template_id: 2, component: 'Coach Body Panels', status: 'Pass', remarks: 'Woodwork good' },
          { template_id: 4, component: 'Suspension Springs', status: 'Pass' }
        ],
        defects: [
          {
            component: 'Window Frames & Glass',
            defect_description: 'Window glass cracked in bay 2',
            severity: 'Major',
            photo_url: 'https://example.com/crack.jpg',
            corrective_action: 'Replace glass pane'
          }
        ]
      })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(`Status ${res.status}: ${err.error || 'Submission failed'}`);
    }
    const data = await res.json();
    createdInspectionId = data.inspectionId;
  });

  // 11. Fetch POH Inspection Report
  if (createdInspectionId) {
    await testStep('11. Fetch Full POH Report (GET /api/poh/inspections/:id)', async () => {
      const res = await fetch(`${BASE_URL}/api/poh/inspections/${createdInspectionId}`);
      if (!res.ok) throw new Error(`Status ${res.status}`);
      const data = await res.json();
      if (!data.inspection || !data.checklist_results || !data.defects) {
        throw new Error('Incomplete inspection report structure');
      }
    });
  }

  // 12. Maintenance Logs
  await testStep('12. Fetch Maintenance Logs (GET /api/maintenance)', async () => {
    const res = await fetch(`${BASE_URL}/api/maintenance`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('Expected array of maintenance logs');
  });

  // 13. Inter-Shop Memo Creation (C&W -> Painting Shop)
  let parentMemoId = null;
  let subMemoId = null;
  if (createdCoachId && authToken) {
    await testStep('13. Dispatch Primary Memo: C&W to Painting Shop (POST /api/memos)', async () => {
      const res = await fetch(`${BASE_URL}/api/memos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          coach_id: createdCoachId,
          sender_shop_code: '0516040',
          sender_shop_name: 'Carriage & Wagon Depot',
          receiver_shop_code: '0516030',
          receiver_shop_name: 'Painting Shop',
          component_name: 'Exterior Teak Panels',
          quantity: 2,
          work_required: 'Surface prep and heritage gloss varnish'
        })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(`Status ${res.status}: ${err.error || 'Failed'}`);
      }
      const data = await res.json();
      parentMemoId = data.memo_id;
      if (!parentMemoId) throw new Error('No memo_id returned');
    });

    // 14. Painting Shop forwards sub-memo to Welding Shop
    if (parentMemoId) {
      await testStep('14. Forward Sub-Memo: Painting Shop to Welding Shop (POST /api/memos/:id/forward)', async () => {
        const res = await fetch(`${BASE_URL}/api/memos/${parentMemoId}/forward`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          },
          body: JSON.stringify({
            receiver_shop_code: '0516035',
            receiver_shop_name: 'Welding Shop',
            work_required: 'Panel bracket crack discovered during sanding; requires structural MIG weld',
            reason: 'Underlying stress crack found during paint prep',
            priority: 'High'
          })
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(`Status ${res.status}: ${err.error || 'Failed'}`);
        }
        const data = await res.json();
        subMemoId = data.sub_memo_id;
        if (!subMemoId) throw new Error('No sub_memo_id returned');
      });

      // 15. Inspect Full Inter-Shop Chain
      await testStep('15. Trace Inter-Shop Chain (GET /api/memos/:id/chain)', async () => {
        const res = await fetch(`${BASE_URL}/api/memos/${parentMemoId}/chain`, {
          headers: { Authorization: `Bearer ${authToken}` }
        });
        if (!res.ok) throw new Error(`Status ${res.status}`);
        const data = await res.json();
        if (data.hops.length < 2) throw new Error(`Expected at least 2 hops in chain, got ${data.hops.length}`);
      });

      // 16. Return Sub-memo from Welding back to Painting
      if (subMemoId) {
        await testStep('16. Return Sub-Memo to Parent Shop (PATCH /api/memos/:id/return)', async () => {
          const res = await fetch(`${BASE_URL}/api/memos/${subMemoId}/return`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${authToken}` }
          });
          if (!res.ok) throw new Error(`Status ${res.status}`);
          const data = await res.json();
          if (data.status !== 'Returned') throw new Error('Status not updated to Returned');
        });
      }
    }
  }

  // Clean up test coach
  if (createdCoachId) {
    await testStep('17. Clean Up Test Coach (DELETE /api/coaches/:id)', async () => {
      const res = await fetch(`${BASE_URL}/api/coaches/${createdCoachId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` }
      });
      if (!res.ok) throw new Error(`Status ${res.status}`);
    });
  }

  console.log(`\n==================================================`);
  console.log(`  Test Results: ${passedCount} Passed, ${failedCount} Failed`);
  if (failedCount === 0) {
    console.log(`  🎉 ALL BACKEND APIS ARE 100% OPERATIONAL!`);
  } else {
    console.log(`  ⚠️ Some tests failed. Check if MySQL has schema loaded.`);
  }
  console.log(`==================================================\n`);
}

runTests().catch((err) => {
  console.error('\n❌ Could not connect to server.');
  console.error('Make sure your server is running with: npm run dev\n');
  process.exit(1);
});
