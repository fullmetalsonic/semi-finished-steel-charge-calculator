// Serve only the generated PC files, bound to a temporary loopback port.
const {createServer}=require("node:http");
const {readFileSync,readdirSync}=require("node:fs");
const {spawn}=require("node:child_process");
const base="web/dist/client/pc";
const index=readFileSync(base+"/index.html","utf8");
const files=new Map([["/",["text/html; charset=utf-8",index]]]);
for(const file of readdirSync(base+"/assets")){
  if(!index.includes("./assets/"+file))continue;
  files.set("/assets/"+file,[file.endsWith(".css")?"text/css":"text/javascript",readFileSync(base+"/assets/"+file)]);
}
if(files.size!==3)throw Error("missing PC files");
const server=createServer((req,res)=>{
  const file=files.get(req.url);
  if(!file||req.method!=="GET"){res.writeHead(404);res.end();return}
  res.writeHead(200,{"Content-Type":file[0],"Cache-Control":"no-store"});res.end(file[1]);
});
server.listen(0,"127.0.0.1",async()=>{
  const env={...process.env,CALC_URL:"http://127.0.0.1:"+server.address().port+"/"};
  try{
    for(const name of process.argv.includes("--table-only") ? ["lot-table"] : process.argv.includes("--link-only") ? ["lot-link"] : ["pc-tabs","lot-delete","lot-edit","lot-empty","lot-link","lot-table","lot-workflow","lot-layout","pc-boundary","countdown","layout","production-inputs"]){
      console.log("PC site",name);
      const code=await new Promise((resolve,reject)=>spawn(process.execPath,["scripts/test-"+name+".cjs"],{env,stdio:"inherit",windowsHide:true})
        .on("error",reject).on("exit",resolve));
      if(code!==0){process.exitCode=1;return}
    }
  } finally {server.close()}
});
