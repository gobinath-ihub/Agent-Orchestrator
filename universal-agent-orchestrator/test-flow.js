async function run() {
  try {
    console.log("1. Calling /api/projects");
    const p = await fetch('http://localhost:3000/api/projects', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ name: "Test Project" })
    });
    const pData = await p.json();
    const pid = pData.id;
    console.log("Project created:", pid);

    console.log("2. Calling /api/plan");
    const plan = await fetch('http://localhost:3000/api/plan', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({
        description: "Do some test goal",
        projectId: pid
      })
    });
    const planData = await plan.json();
    console.log("Plan generated:", JSON.stringify(planData, null, 2));

    console.log("3. Calling /api/execute");
    const exec = await fetch('http://localhost:3000/api/execute', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ plan: planData })
    });
    const execData = await exec.json();
    console.log("Execution result:", JSON.stringify(execData, null, 2));
  } catch (err) {
    console.error(err);
  }
}
run();
