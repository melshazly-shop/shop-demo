// Restores db.json from a private HF dataset (when configured), then starts the server.
const fs=require('fs'),path=require('path');
const DIR=process.env.DATA_DIR||path.join(__dirname,'data');fs.mkdirSync(DIR,{recursive:true});
const FILE=path.join(DIR,'db.json');
const REPO=process.env.HF_DATA_REPO,TOK=process.env.HF_TOKEN;
(async()=>{if(REPO&&TOK&&!fs.existsSync(FILE)){
  try{const r=await fetch('https://huggingface.co/datasets/'+REPO+'/resolve/main/db.json',{headers:{authorization:'Bearer '+TOK}});
    if(r.ok){const t=await r.text();JSON.parse(t);fs.writeFileSync(FILE,t);console.log('restored db from HF dataset')}
    else console.log('no remote db yet:',r.status)}catch(e){console.log('restore failed:',e.message)}}
 require('./server.js');})();
