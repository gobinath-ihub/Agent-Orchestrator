const mongoose = require('mongoose');
const crypto = require('crypto');

const data = {
  "Physical AI & Frontier Robotics Platform": [
    { role: "CTO", name: "Chief Technology Officer", capabilities: ["Robotics software architecture", "Multi-robot coordination (ROS 2, DDS)", "SLAM and navigation stacks", "Real-time task allocation algorithms", "Edge/cloud infrastructure", "WMS integration APIs", "Sensor fusion and computer vision"] },
    { role: "CPO", name: "Chief Product Officer", capabilities: ["Product discovery for industrial automation", "Warehouse operations domain knowledge", "User experience for operator interfaces", "Requirements engineering", "Regulatory and compliance awareness"] },
    { role: "CISO", name: "Chief Information Security Officer", capabilities: ["Industrial control systems (ICS/OT) security", "Secure boot and firmware signing", "Network segmentation (IT/OT)", "Zero-trust architecture for robot fleets", "Safety-security co-engineering (IEC 62443, ISO 13849)"] },
    { role: "COO", name: "Chief Operating Officer", capabilities: ["Industrial deployment and commissioning", "Preventive/predictive maintenance programs", "Safety procedures and risk assessment", "Change management for warehouse staff", "Vendor and contractor management"] },
    { role: "CFO", name: "Chief Financial Officer", capabilities: ["Robotics CapEx/OpEx modeling", "Total cost of ownership (TCO) analysis", "Pricing strategy for RaaS vs. sale", "Financial risk assessment", "Investor and board reporting"] }
  ],
  "Employee Gamification & Recognition Platform": [
    { role: "CPO", name: "Chief Product Officer", capabilities: ["Product vision & strategy", "User experience design", "Gamification mechanics", "Fairness & ethics in employee-facing products", "Stakeholder alignment (HR, engineering, leadership)"] },
    { role: "CTO", name: "Chief Technology Officer", capabilities: ["Distributed systems architecture", "Event-driven integration (Kafka, CDC)", "API design & third-party integrations", "Privacy-enhancing technologies (PETs)", "Scalable microservices & data platforms"] },
    { role: "CISO", name: "Chief Information Security Officer", capabilities: ["Data privacy regulations (GDPR, CCPA, LGPD)", "Employee monitoring law & ethics", "Zero-trust architecture", "Data governance & DPIA", "Incident response & audit readiness"] },
    { role: "CDO", name: "Chief Data Officer", capabilities: ["Machine learning for behavioral analytics", "Algorithmic fairness & bias mitigation", "Explainable AI (SHAP, LIME)", "Psychometrics & organizational network analysis", "Data quality & observability"] }
  ],
  "AI-Native Software & Cognitive Infrastructure Platform": [
    { role: "CTO", name: "Chief Technology Officer", capabilities: ["Distributed AI systems design", "Multimodal model orchestration", "Developer platform architecture", "Scalable inference infrastructure"] },
    { role: "CPO", name: "Chief Product Officer", capabilities: ["Multi-product portfolio management", "AI-native UX design", "Developer & enterprise product strategy", "Community-driven product loops"] },
    { role: "CAIO", name: "Chief AI Officer", capabilities: ["Foundation model selection & fine-tuning", "RAG & citation system design", "Code generation & program synthesis", "Generative media model pipelines", "Legal LLM domain adaptation"] },
    { role: "CLO", name: "Chief Legal Officer", capabilities: ["Legal domain knowledge (M&A, contracts, compliance)", "AI liability & professional responsibility", "Data privacy & client confidentiality", "Regulatory compliance (GDPR, SOC 2, legal ethics rules)"] },
    { role: "CISO", name: "Chief Information Security Officer", capabilities: ["AI/ML model security", "Prompt injection/data extraction protection", "Multi-tenant data isolation", "Code execution sandboxing", "Content moderation & IP protection"] },
    { role: "CMO", name: "Chief Media & Community Officer", capabilities: ["Creator economy & community building", "Generative media product experience", "Content policy & brand safety", "Viral loop & network effect design"] },
    { role: "CFO", name: "Chief Financial Officer", capabilities: ["AI infrastructure cost modeling", "Multi-product pricing & packaging", "Unit economics & margin optimization", "Fundraising & capital strategy"] }
  ],
  "Physical AI, Robotics & Frontier Hardware Innovation Platform": [
    { role: "CTO", name: "Chief Technology Officer", capabilities: ["Systems architecture", "Robotics & autonomy stacks", "AI/ML infrastructure", "Hardware/software co-design", "Space systems engineering"] },
    { role: "CPO", name: "Chief Product Officer", capabilities: ["Product strategy", "Roadmap planning", "Market analysis", "User research", "Platform product management"] },
    { role: "CFO", name: "Chief Financial Officer", capabilities: ["Financial modeling", "Unit economics", "Fundraising", "Capital allocation", "Deep-tech venture finance"] },
    { role: "COO", name: "Chief Operating Officer", capabilities: ["Manufacturing strategy", "Supply chain management", "Field operations", "Quality systems", "Regulatory operations"] },
    { role: "CSO", name: "Chief Science Officer", capabilities: ["AI/ML research leadership", "Embodied AI", "Robotics control theory", "Sim-to-real transfer", "Multimodal foundation models"] },
    { role: "CRO", name: "Chief Regulatory Officer", capabilities: ["Regulatory strategy", "Aviation regulation (FAA/EASA)", "Space law & licensing", "Robotics safety standards", "AI governance"] },
    { role: "CISO", name: "Chief Information Security Officer", capabilities: ["Cyber-physical security", "IoT/OT security", "Satellite ground security", "AI/ML model security", "Supply-chain security"] }
  ],
  "AI-Powered Healthcare Management Platform": [
    { role: "CTO", name: "Chief Technology Officer", capabilities: ["Distributed systems architecture", "Cloud security & encryption", "AI/ML platform engineering", "Healthcare interoperability (FHIR/HL7)"] },
    { role: "CPO", name: "Chief Product Officer", capabilities: ["Clinical product design", "Patient engagement platforms", "Healthcare workflow optimization", "Regulatory product compliance"] },
    { role: "CISO", name: "Chief Information Security Officer", capabilities: ["HIPAA/HITECH compliance", "Zero-trust architecture", "Risk assessment & audit", "Incident response"] },
    { role: "CAIO", name: "Chief AI Officer", capabilities: ["Clinical ML/NLP", "Model validation & bias mitigation", "FDA SaMD regulatory pathways", "Explainable AI"] },
    { role: "COO", name: "Chief Operating Officer", capabilities: ["Healthcare operations", "EHR integration & interoperability", "Change management", "Vendor management"] },
    { role: "CMO", name: "Chief Medical Officer", capabilities: ["Clinical informatics", "AI/ML model clinical validation", "Clinical decision support (CDS) best practices", "Regulatory pathway for SaMD (FDA)", "Clinician change management"] },
    { role: "CDO", name: "Chief Data Officer", capabilities: ["Healthcare data governance", "FHIR data modeling & terminology services (SNOMED, LOINC, RxNorm)", "MLOps/feature store architecture", "Data lineage & quality observability", "Synthetic data & de-identification"] }
  ],
  "Autonomous Enterprise IT Incident Resolution Platform": [
    { role: "CTO", name: "Chief Technology Officer", capabilities: ["Distributed systems architecture", "AI/ML model serving & reasoning", "API gateway & integration patterns", "Cloud-native infrastructure (K8s, serverless)", "Observability & telemetry"] },
    { role: "CISO", name: "Chief Information Security Officer", capabilities: ["Zero Trust architecture", "Policy-as-code (OPA/Rego)", "Audit logging & tamper-proof storage", "Compliance frameworks (SOC 2, ISO 27001)", "Secure software supply chain"] },
    { role: "CPO", name: "Chief Product Officer", capabilities: ["ITSM/ITIL incident management", "Product design for operator tooling", "Knowledge management systems", "UX for high-stakes automation", "Stakeholder alignment"] },
    { role: "COO", name: "Chief Operating Officer", capabilities: ["Site reliability engineering", "Incident response operations", "SLA/SLO design", "Change management", "Production readiness"] },
    { role: "CAIO", name: "Chief AI Officer", capabilities: ["AI/ML operations", "Model governance", "Explainable AI", "AI safety", "Evaluation frameworks"] },
    { role: "CDO", name: "Chief Data Officer", capabilities: ["Data governance", "Knowledge graphs", "Data quality", "Semantic modeling", "Enterprise data architecture"] }
  ],
  "DHL Warehouse Workforce Optimization Platform": [
    { role: "COO", name: "Chief Operating Officer", capabilities: ["Warehouse process design", "Labor standards & productivity measurement", "Network operations management", "SLA governance"] },
    { role: "CTO", name: "Chief Technology Officer", capabilities: ["WMS/TMS architecture", "Automation & robotics integration", "AI/ML for demand forecasting & scheduling", "Real-time data platforms", "Scalable cloud infrastructure"] },
    { role: "CHRO", name: "Chief Human Resources Officer", capabilities: ["Strategic workforce planning", "Labor relations & union engagement", "Upskilling/reskilling program design", "Talent acquisition for logistics", "Change management & adoption"] },
    { role: "CFO", name: "Chief Financial Officer", capabilities: ["Logistics cost modeling", "Capital allocation & ROI analysis", "Labor cost optimization", "Business case development", "Financial risk assessment"] },
    { role: "CPO", name: "Chief Product Officer", capabilities: ["Product strategy & roadmap", "UX design for operational tools", "Agile delivery management", "Stakeholder alignment", "Metrics & experimentation"] },
    { role: "CSO", name: "Chief Security Officer", capabilities: ["OT/IT security convergence", "Purdue model modernization", "Zero-trust network segmentation", "Identity & access management", "Threat modeling for AI/ML pipelines and data poisoning", "NIS2, GDPR, ISO 27001, TISAX compliance"] }
  ],
  "Climate Tech & Advanced Biotechnology Platform": [
    { role: "CTO", name: "Chief Technology Officer", capabilities: ["Cross-domain system architecture", "Fusion energy systems engineering", "Grid storage technology assessment", "Biotech platform architecture"] },
    { role: "CSO", name: "Chief Science Officer", capabilities: ["Fusion plasma physics & confinement science", "Electrochemical & thermal storage materials science", "CRISPR/gene-drive/synthetic genome engineering", "Metabolic pathway design & chassis optimization"] },
    { role: "CPO", name: "Chief Product Officer", capabilities: ["Deep-tech product strategy & roadmapping", "Energy market design (PPAs, capacity markets)", "Biotech regulatory strategy (FDA/EMA/USDA)", "Industrial offtake agreements & partnerships"] },
    { role: "COO", name: "Chief Operating Officer", capabilities: ["Large-scale facility construction & commissioning", "Biotech GMP facility operations", "High-voltage/cryogenic infrastructure", "Talent acquisition for fusion physicists & synthetic biologists"] },
    { role: "CFO", name: "Chief Financial Officer", capabilities: ["Deep-tech capital strategy", "Project finance for energy infrastructure", "Biotech venture financing & milestone-based funding", "IP monetization & royalty structuring"] }
  ],
  "AI-Powered Remote Patient Monitoring Platform": [
    { role: "CTO", name: "Chief Technology Officer", capabilities: ["Distributed systems architecture", "Real-time stream processing", "IoT/device integration", "Cloud infrastructure (AWS/GCP/Azure)", "Scalability & reliability engineering"] },
    { role: "CPO", name: "Chief Product Officer", capabilities: ["Healthcare product strategy", "Clinical workflow design", "Patient/consumer UX", "Provider dashboard design", "Regulatory-aligned product requirements"] },
    { role: "CISO", name: "Chief Information Security Officer", capabilities: ["HIPAA/HITECH compliance", "Zero-trust architecture", "Data encryption at rest/in transit", "Identity & access management", "Security incident response", "Third-party risk management"] },
    { role: "CMO", name: "Chief Medical Officer", capabilities: ["Clinical validation & safety", "FDA SaMD/510(k) regulatory strategy", "Medical device interoperability (IEEE 11073, HL7)", "Clinical risk management (ISO 14971)", "Evidence-based alert thresholds", "Provider adoption & liability mitigation"] },
    { role: "CAIO", name: "Chief AI Officer", capabilities: ["Medical ML model development", "Time-series anomaly detection", "Model validation & FDA AI/ML SaMD", "Explainable AI (SHAP/LIME)", "Bias detection & health equity", "MLOps & model monitoring"] }
  ],
  "AI-Powered Business & Product Requirements Management": [
    { role: "Business Analyst", name: "Business Requirements Analyst", capabilities: ["Analyzes and structures business requirements"] },
    { role: "Product Manager", name: "Product Strategy Lead", capabilities: ["Handles product strategy, requirements prioritization, and product direction"] },
    { role: "UX/Integration Designer", name: "Platform UX & Integration Designer", capabilities: ["Handles platform UX and system/integration design"] }
  ]
};

mongoose.connect('mongodb://localhost:27017/orchestrator').then(async () => {
  const db = mongoose.connection.db;
  
  const projects = await db.collection('projects').find().toArray();
  let totalRestored = 0;

  for (const proj of projects) {
    if (data[proj.name]) {
      console.log(`Restoring exact custom agents for: ${proj.name}`);
      
      const ceo = await db.collection('agents').findOne({ projectId: proj.id, name: 'CEO' });
      const parentId = ceo ? ceo.id : 'ceo';
      
      // Delete any existing non-CEO agents to ensure a clean restore
      await db.collection('agents').deleteMany({ projectId: proj.id, name: { $ne: 'CEO' } });

      const agentsToCreate = data[proj.name];

      for (const exec of agentsToCreate) {
        await db.collection('agents').insertOne({
          id: crypto.randomUUID(),
          projectId: proj.id,
          name: exec.name,
          role: exec.role,
          type: 'CSUITE_AGENT', // Even the business analysts will act as level 2 C-Suite agents
          status: 'ready',
          parentAgentId: parentId,
          capabilities: exec.capabilities,
          adapterType: 'nvidia',
          createdAt: new Date(),
          updatedAt: new Date()
        });
        totalRestored++;
      }
    }
  }
  
  console.log(`Successfully restored ${totalRestored} exact custom agents across ${Object.keys(data).length} projects.`);
  process.exit(0);
}).catch(console.error);
