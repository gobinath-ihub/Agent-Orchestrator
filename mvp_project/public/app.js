document.addEventListener("DOMContentLoaded", () => {
  const btn = document.getElementById("analyze-btn");
  const input = document.getElementById("problem-statement");
  const viewProblemBtn = document.getElementById("btn-view-problem");
  
  // Left Panel Elements
  const workflowCurrentStage = document.getElementById("workflow-current-stage");
  const workflowCurrentAction = document.getElementById("workflow-current-action");
  const workflowStatus = document.getElementById("workflow-status");
  const workflowEstTime = document.getElementById("workflow-est-time");
  const headerSpinner = document.getElementById("header-spinner");
  
  const canvasExecutives = document.getElementById("canvas-executives");
  const ceoNode = document.getElementById("canvas-node-CEO");
  const ceoStatus = document.getElementById("canvas-node-status-CEO");
  
  const executiveIntelSection = document.getElementById("executive-intel-section");
  const executiveIntelList = document.getElementById("executive-intel-list");

  // Right Panel Elements
  const chatFeed = document.getElementById("chat-feed");
  const chatStatusDot = document.getElementById("chat-status-dot");
  const chatStageMsg = document.getElementById("chat-stage-msg");

  // Context & Plan State
  let activeProjectId = null;
  let activeMissionId = null;
  let activePlanId = null;
  let activeExecutives = [];
  let isExecuting = false;
  
  // Context Display
  const projectContextHeader = document.getElementById("project-context-header");
  const displayProjectName = document.getElementById("display-project-name");
  const displayMissionStatement = document.getElementById("display-mission-statement");
  const newGoalBtn = document.getElementById("new-goal-btn");

  // Local storage for drawer metrics
  const execData = {
    'CEO': {
       title: 'Chief Executive Officer',
       summary: 'Orchestrates the strategic breakdown, delegates specific sub-problems to advisors, and consolidates the final synthesis.',
       status: 'Idle',
       tasks: [
         'Extract Grounding Context constraints',
         'Formulate optimal executive team selection',
         'Delegate domain assignments',
         'Validate peer alignments',
         'Consolidate final Problem Breakdown Report'
       ],
       findings: [],
       validation: 'Calculating...',
       duration: '—',
       confidence: 'Not Available',
       evidence: '—'
    }
  };

  // Role details mapping
  const roleTitles = {
    'CTO': 'Chief Technology Officer',
    'CFO': 'Chief Financial Officer',
    'COO': 'Chief Operating Officer',
    'CMO': 'Chief Marketing Officer',
    'CSO': 'Chief Strategy Officer',
    'CPO': 'Chief Product Officer'
  };

  // SVGs matching Lucide
  const userSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>`;
  const ceoSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 20V8a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/><path d="M12 12v.01"/><path d="M8 16h8"/></svg>`;
  const defaultSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>`;
  const botSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><line x1="9" x2="15" y1="9" y2="9"/><line x1="9" x2="15" y1="15" y2="15"/></svg>`;

  function getRoleAvatar(role) {
    if(role.toUpperCase() === 'CEO') return ceoSvg;
    return defaultSvg;
  }

  /* --- ONBOARDING LOGIC --- */
  
  const onboardingOverlay = document.getElementById('onboarding-container');
  const stepProject = document.getElementById('ob-step-project');
  const stepMission = document.getElementById('ob-step-mission');
  const stepConfirm = document.getElementById('ob-step-confirm');
  const stepCeo = document.getElementById('ob-step-ceo');

  function showStep(stepEl) {
    document.querySelectorAll('.ob-step').forEach(el => el.classList.remove('active'));
    stepEl.classList.add('active');
  }

  // Init
  const storedProjectId = localStorage.getItem('csuite_projectId');
  const storedMissionId = localStorage.getItem('csuite_missionId');
  if (storedProjectId && storedMissionId) {
    // Returning user
    activeProjectId = storedProjectId;
    activeMissionId = storedMissionId;
    onboardingOverlay.classList.add('hidden');
    
    // Load context for display
    fetch(`/api/project/${activeProjectId}`)
      .then(r => r.json())
      .then(p => {
         if (p && !p.error) {
           projectContextHeader.classList.remove("hidden");
           displayProjectName.innerText = `Project: ${p.name}`;
           newGoalBtn.classList.remove("hidden");
         } else {
           onboardingOverlay.classList.remove('hidden');
         }
      });
      
    fetch(`/api/mission/${activeMissionId}`)
      .then(r => r.json())
      .then(m => {
         if (m && !m.error) displayMissionStatement.innerText = `Mission: ${m.statement}`;
      });
  }

  // Step 1: Project
  document.getElementById('ob-next-project').addEventListener('click', async () => {
    const name = document.getElementById('ob-project-name').value.trim();
    const desc = document.getElementById('ob-project-desc').value.trim();
    if (!name) return alert('Project name is required');
    
    // Save to API
    const res = await fetch('/api/project', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description: desc })
    });
    const project = await res.json();
    activeProjectId = project.id;
    localStorage.setItem('csuite_projectId', activeProjectId);
    
    showStep(stepMission);
  });

  // Step 2: Mission Options
  document.getElementById('ob-opt-direct').addEventListener('click', () => {
    document.getElementById('ob-opt-direct').classList.add('selected');
    document.getElementById('ob-opt-guided').classList.remove('selected');
    document.getElementById('ob-mission-direct').classList.remove('hidden');
    document.getElementById('ob-mission-guided').classList.add('hidden');
  });
  
  document.getElementById('ob-opt-guided').addEventListener('click', () => {
    document.getElementById('ob-opt-guided').classList.add('selected');
    document.getElementById('ob-opt-direct').classList.remove('selected');
    document.getElementById('ob-mission-guided').classList.remove('hidden');
    document.getElementById('ob-mission-direct').classList.add('hidden');
  });

  document.getElementById('ob-back-mission').addEventListener('click', () => {
    showStep(stepProject);
  });

  document.getElementById('ob-next-mission').addEventListener('click', async () => {
    let statement = "";
    if (document.getElementById('ob-opt-direct').classList.contains('selected')) {
      statement = document.getElementById('ob-mission-statement').value.trim();
    } else {
      const q1 = document.getElementById('ob-guide-1').value.trim();
      const q2 = document.getElementById('ob-guide-2').value.trim();
      const q3 = document.getElementById('ob-guide-3').value.trim();
      statement = `Building ${q1} for ${q2} to achieve ${q3}.`;
    }
    if (!statement || statement.length < 5) return alert('Please define a mission.');

    // Save to API
    const res = await fetch('/api/mission', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: activeProjectId, statement })
    });
    const mission = await res.json();
    activeMissionId = mission.id;
    localStorage.setItem('csuite_missionId', activeMissionId);
    // Move to Goal step
    showStep(document.getElementById('ob-step-goal'));
  });

  // Step 3: User Goal
  document.getElementById('ob-back-goal').addEventListener('click', () => {
    showStep(stepMission);
  });

  document.getElementById('ob-start-ceo').addEventListener('click', async () => {
    const goalText = document.getElementById('ob-user-goal').value.trim();
    if (!goalText) return alert('Please enter an orchestration goal.');
    
    showStep(stepCeo);
    // Call Plan API
    const res = await fetch('/api/plan', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: activeProjectId, missionId: activeMissionId, goal: goalText })
    });
    const plan = await res.json();
    activePlanId = plan.id;
    
    // Update Plan UI
    document.getElementById('ceo-status-expertise').innerHTML = `<span class="icon check">&check;</span> Determining required expertise`;
    document.getElementById('ceo-status-plan').innerHTML = `<span class="icon check">&check;</span> Building orchestration plan`;
    
    const decision = plan.decision;
    const csuiteList = document.getElementById('ob-plan-csuite');
    csuiteList.innerHTML = '';
    if (decision.requiredAgents) {
      decision.requiredAgents.forEach(a => {
        const li = document.createElement('li');
        li.innerHTML = `<strong>${a.role}</strong> - ${a.reason}`;
        csuiteList.appendChild(li);
      });
    }

    const tasksList = document.getElementById('ob-plan-tasks');
    tasksList.innerHTML = '';
    if (decision.tasks) {
      decision.tasks.forEach(t => {
        const li = document.createElement('li');
        li.innerHTML = `<strong>${t.assignedRole}:</strong> ${t.title}`;
        tasksList.appendChild(li);
      });
    }
    
    document.getElementById('ob-ceo-plan-result').classList.remove('hidden');
  });

  // Step 4: Execute Plan
  document.getElementById('ob-start-orchestration').addEventListener('click', () => {
    onboardingOverlay.classList.add('hidden');
    
    // Setup Context Display in Workspace
    fetch(`/api/project/${activeProjectId}`).then(r => r.json()).then(p => {
      projectContextHeader.classList.remove("hidden");
      displayProjectName.innerText = `Project: ${p.name}`;
      newGoalBtn.classList.remove("hidden");
    });
    fetch(`/api/mission/${activeMissionId}`).then(r => r.json()).then(m => {
      displayMissionStatement.innerText = `Mission: ${m.statement}`;
    });

    startExecutionStream(`/api/execute?planId=${activePlanId}`);
  });


  /* --- WORKSPACE LOGIC --- */

  newGoalBtn.addEventListener('click', () => {
    input.focus();
  });

  btn.addEventListener("click", async () => {
    const goalText = input.value.trim();
    if (!goalText || isExecuting) return;

    isExecuting = true;
    btn.disabled = true;
    input.disabled = true;

    resetWorkspace();
    addUserMessage(goalText);
    addAIMessage("Generating new orchestration plan for your goal...");
    
    updateStageHeader("Task Received", "Connecting to CEO Agent...", "running", "Processing", "Calculating...");
    updateHorizontalTimeline("step-task-received");
    
    // Generate new plan
    const res = await fetch('/api/plan', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: activeProjectId, missionId: activeMissionId, goal: goalText })
    });
    const plan = await res.json();
    if (plan.id) {
       addAIMessage("Plan generated. Starting execution.", "System Orchestrator");
       startExecutionStream(`/api/execute?planId=${plan.id}`);
    } else {
       addAIMessage("Failed to generate plan.", "System Error");
    }
  });


  function startExecutionStream(url) {
    const source = new EventSource(url);

    source.addEventListener("Task Created", (e) => {
      updateStageHeader("New Task", "Task received...", "running", "Processing", "Calculating...");
      updateHorizontalTimeline("step-task-received");
    });

    source.addEventListener("CEO Analyzing", (e) => {
      updateNodeState("CEO", "running", "Analyzing");
      updateStageHeader("CEO Analysis", "CEO is analyzing the task...", "running", "Processing", "Calculating...");
      updateHorizontalTimeline("step-ceo-analysis");
    });

    source.addEventListener("Capabilities Identified", (e) => {
      updateHorizontalTimeline("step-capability-identification");
    });

    source.addEventListener("Executives Selected", (e) => {
      const data = JSON.parse(e.data);
      if (data.data) {
        activeExecutives = data.data.map(exec => exec.role);
        populateExecutiveNodes(data.data);
        updateNodeState("CEO", "running", "Selecting Team");
        updateHorizontalTimeline("step-executive-selection");
        addAIMessage(`Assigned executive agents: <strong>${activeExecutives.join(", ")}</strong>.`, "CEO Agent");
      }
    });

    source.addEventListener("Tasks Created", (e) => {
      updateStageHeader("Task Breakdown", "Creating detailed executive tasks...", "running", "Processing", "Calculating...");
      updateHorizontalTimeline("step-task-breakdown");
    });

    source.addEventListener("assignments_created", (e) => {
      const data = JSON.parse(e.data);
      if (data.assignments) {
        populateExecutiveAssignmentCards(data.assignments);
        activeExecutives.forEach(role => {
          updateNodeState(role, "running", "Executing");
        });
      }
    });

    source.addEventListener("Results Returned", (e) => {
       activeExecutives.forEach(role => {
          updateNodeState(role, "completed", "Done");
       });
    });

    source.addEventListener("CEO Consolidating", (e) => {
      updateNodeState("CEO", "running", "Consolidating");
      updateStageHeader("Consolidating", "Synthesizing final report...", "running", "Finishing", "—");
    });

    source.addEventListener("Final Result", (e) => {
      const data = JSON.parse(e.data);
      updateNodeState("CEO", "completed", "Done");
      updateStageHeader("COMPLETED", "Goal achieved.", "completed", "Finished", "—");
      addAIMessage(`<strong>Final Result:</strong><br>${marked.parse(data.finalResponse)}`, "CEO Agent");
    });

    source.addEventListener("complete", (e) => {
      source.close();
      isExecuting = false;
      btn.disabled = false;
      input.disabled = false;
      input.value = "";
    });

    source.addEventListener("error", (e) => {
      let msg = "An unknown error occurred.";
      try {
        const data = JSON.parse(e.data);
        if (data.message) msg = data.message;
      } catch (err) {}
      
      updateStageHeader("Error", msg, "failed", "Error", "—");
      addAIMessage(`<strong>System Error:</strong> ${msg}`, "System Orchestrator");
      
      source.close();
      isExecuting = false;
      btn.disabled = false;
      input.disabled = false;
    });
  }

  /* --- UTILITIES --- */

  function openDrawer(role) {
    const data = execData[role];
    if (!data) return;
    
    document.getElementById("drawer-role-title").innerText = role;
    document.getElementById("drawer-role-subtitle").innerText = data.title;
    document.getElementById("drawer-avatar").innerHTML = getRoleAvatar(role);
    document.getElementById("drawer-status-val").innerText = data.status;
    document.getElementById("drawer-duration-val").innerText = data.duration;
    document.getElementById("drawer-task-title").innerText = data.taskTitle || 'Waiting for delegation...';
    document.getElementById("drawer-assignment-reason").innerText = data.reasonForAssignment || 'Waiting for delegation...';
    document.getElementById("detail-drawer").classList.add("open");
  }

  document.getElementById("close-drawer-btn").addEventListener("click", () => {
    document.getElementById("detail-drawer").classList.remove("open");
  });

  ceoNode.addEventListener("click", () => openDrawer('CEO'));

  function drawConnectorLines() {
    const svg = document.getElementById("canvas-connectors-svg");
    if (!svg) return;
    svg.innerHTML = "";
    if (!ceoNode || ceoNode.classList.contains("pending")) return;
    
    const ceoRect = ceoNode.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();
    const ceoX = ceoRect.left + ceoRect.width / 2 - svgRect.left;
    const ceoY = ceoRect.bottom - svgRect.top;
    
    const execNodes = document.querySelectorAll(".exec-node-card");
    execNodes.forEach(node => {
      const nodeRect = node.getBoundingClientRect();
      const nodeX = nodeRect.left + nodeRect.width / 2 - svgRect.left;
      const nodeY = nodeRect.top - svgRect.top;
      const dy = nodeY - ceoY;
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", `M ${ceoX} ${ceoY} C ${ceoX} ${ceoY + dy/2}, ${nodeX} ${nodeY - dy/2}, ${nodeX} ${nodeY}`);
      
      let pathClass = "connector-path";
      if (node.classList.contains("running")) pathClass += " active";
      else if (node.classList.contains("completed")) pathClass += " completed";
      path.setAttribute("class", pathClass);
      
      svg.appendChild(path);
    });
  }

  window.addEventListener("resize", drawConnectorLines);

  function addChatMessage(senderName, svgIcon, content, isUser = false) {
    const bubble = document.createElement("div");
    bubble.className = `message-bubble ${isUser ? 'user' : 'system'}`;
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const displayName = isUser ? "You" : "Agent";
    bubble.innerHTML = `
      <div class="avatar-icon">${svgIcon}</div>
      <div class="message-wrapper">
        <div class="message-meta-header">
          <span class="sender-name">${displayName}</span>
          <span class="timestamp">${timeStr}</span>
        </div>
        <div class="message-content-bubble">${content}</div>
      </div>
    `;
    chatFeed.appendChild(bubble);
    chatFeed.scrollTop = chatFeed.scrollHeight;
  }

  function addAIMessage(text, sender = "System Orchestrator") {
    addChatMessage(sender, botSvg, text, false);
  }

  function addUserMessage(text) {
    addChatMessage("You", userSvg, text, true);
  }

  function updateStageHeader(stage, action, statusClass, statusText, estTime) {
    workflowCurrentStage.innerText = stage;
    workflowCurrentAction.innerText = action;
    workflowStatus.innerText = statusText;
    workflowStatus.className = `status-val ${statusClass}`;
    workflowEstTime.innerText = estTime;
    
    if (statusClass === "running") {
      headerSpinner.classList.add("active");
      chatStatusDot.className = "indicator-dot active";
    } else {
      headerSpinner.classList.remove("active");
      if (statusClass === "completed") {
        chatStatusDot.className = "indicator-dot success";
      } else if (statusClass === "failed") {
        chatStatusDot.className = "indicator-dot error";
      } else {
        chatStatusDot.className = "indicator-dot idle";
      }
    }
    chatStageMsg.innerText = stage + ": " + statusText;
  }

  function updateHorizontalTimeline(activeStepId) {
    const steps = [
      { id: "step-task-received" },
      { id: "step-ceo-analysis" },
      { id: "step-capability-identification" },
      { id: "step-executive-selection" },
      { id: "step-task-breakdown" },
      { id: "step-task-assignment" },
      { id: "step-assignments-finalized" }
    ];

    let foundActive = false;
    steps.forEach(step => {
      const el = document.getElementById(step.id);
      if (!el) return;
      if (step.id === activeStepId) {
        el.className = "timeline-step active";
        foundActive = true;
      } else if (!foundActive) {
        el.className = "timeline-step completed";
      } else {
        el.className = "timeline-step pending";
      }
    });
  }

  function resetWorkspace() {
    isExecuting = false;
    btn.disabled = false;
    input.disabled = false;
    canvasExecutives.innerHTML = "";
    const steps = document.querySelectorAll(".timeline-step");
    steps.forEach(step => step.className = "timeline-step pending");
    ceoNode.className = "canvas-node ceo pending";
    ceoStatus.innerHTML = `<div class="status-dot"></div> Idle`;
    updateStageHeader("Initializing", "Awaiting problem input...", "pending", "Idle", "—");
  }

  function populateExecutiveNodes(team) {
    canvasExecutives.innerHTML = "";
    team.forEach(exec => {
      execData[exec.role] = { title: exec.role, status: 'Pending' };
      const wrapper = document.createElement("div");
      wrapper.className = "canvas-node-wrapper";
      const node = document.createElement("div");
      node.className = "canvas-node exec-node-card pending";
      node.id = `canvas-node-${exec.role}`;
      node.innerHTML = `<div class="node-avatar">${getRoleAvatar(exec.role)}</div>`;
      const label = document.createElement("div");
      label.className = "node-label";
      label.innerHTML = `<h3>${exec.role}</h3><span class="node-status" id="canvas-node-status-${exec.role}"><div class="status-dot"></div> Pending</span>`;
      wrapper.appendChild(node);
      wrapper.appendChild(label);
      canvasExecutives.appendChild(wrapper);
      node.addEventListener("click", () => openDrawer(exec.role));
    });
    setTimeout(drawConnectorLines, 100);
  }

  function populateExecutiveAssignmentCards(assignments) {
    canvasExecutives.innerHTML = "";
    assignments.forEach(assignment => {
      if (execData[assignment.role]) {
        execData[assignment.role].taskTitle = assignment.taskTitle || assignment.task;
      }
      const wrapper = document.createElement("div");
      wrapper.className = "canvas-node-wrapper";
      const node = document.createElement("div");
      node.className = "canvas-node exec-node-card assigned";
      node.id = `canvas-node-${assignment.role}`;
      node.innerHTML = `<div class="node-avatar">${getRoleAvatar(assignment.role)}</div>`;
      const label = document.createElement("div");
      label.className = "node-label";
      label.innerHTML = `<h3>${assignment.role}</h3><span class="node-status" id="canvas-node-status-${assignment.role}"><div class="status-dot"></div> Assigned</span>`;
      wrapper.appendChild(node);
      wrapper.appendChild(label);
      canvasExecutives.appendChild(wrapper);
      node.addEventListener("click", () => openDrawer(assignment.role));
    });
    setTimeout(drawConnectorLines, 100);
  }

  function updateNodeState(role, state, statusText) {
    const el = document.getElementById(`canvas-node-${role}`);
    const statusEl = document.getElementById(`canvas-node-status-${role}`);
    if (el) el.className = `canvas-node ${role === 'CEO' ? 'ceo' : 'exec-node-card'} ${state}`;
    if (statusEl) statusEl.innerHTML = `<div class="status-dot"></div> ${statusText}`;
    drawConnectorLines();
  }

});
