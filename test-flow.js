const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();
  
  // 1. Clear localStorage and reload
  await page.goto('http://localhost:5173');
  await page.evaluate(() => localStorage.clear());
  await page.goto('http://localhost:5173');
  
  await page.waitForSelector('input'); // Wait for Project Setup input
  await page.type('input', 'AI-Powered Healthcare Platform');
  
  // 2. Click Next
  await page.click('button[type="submit"]');
  
  // Wait for Mission Setup
  await page.waitForSelector('textarea');
  await page.type('textarea', 'Test Mission');
  await page.click('button[type="submit"]');
  
  // Wait for Goal Setup
  await page.waitForSelector('textarea');
  await page.type('textarea', 'Test Goal');
  await page.click('button[type="submit"]'); // Analyze Goal
  
  // Wait for Ceo Plan
  await page.waitForSelector('button.bg-primary');
  
  const localStorageData = await page.evaluate(() => ({
    project: localStorage.getItem('agy_project'),
    mission: localStorage.getItem('agy_mission'),
    goal: localStorage.getItem('agy_goal'),
    plan: localStorage.getItem('agy_plan')
  }));
  console.log("LocalStorage at CEO Plan:", localStorageData);
  
  // Click Start Orchestration
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const startBtn = btns.find(b => b.textContent.includes('Start Orchestration'));
    if (startBtn) startBtn.click();
  });
  
  // Wait for Dashboard (look for text 'Active Goals' or the project name)
  await page.waitForTimeout(2000);
  
  const dashboardHTML = await page.content();
  const projectNameMatch = dashboardHTML.match(/<h2 class="text-xl font-bold text-primary">([^<]+)<\/h2>/);
  console.log("Project name in Dashboard:", projectNameMatch ? projectNameMatch[1] : "Not Found");
  
  const finalLocalStorage = await page.evaluate(() => localStorage.getItem('agy_project'));
  console.log("LocalStorage project at end:", finalLocalStorage);
  
  await browser.close();
})();
