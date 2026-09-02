const models = [
"meta/llama-3.2-90b-vision-instruct",
"meta/llama-3.2-11b-vision-instruct",
"meta/llama2-70b",
"nvidia/llama-3.1-nemoguard-8b-content-safety",
"nvidia/llama-3.1-nemotron-51b-instruct",
"nvidia/llama-3.2-nv-embedqa-1b-v1"
];
const key = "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";
(async () => {
  for (const m of models) {
    const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method:"POST",
      headers:{"Authorization":`Bearer ${key}`,"Content-Type":"application/json"},
      body:JSON.stringify({model:m,messages:[{role:"user",content:"hi"}],max_tokens:10})
    });
    console.log(m, res.status);
  }
})();
