import http from "node:http"; import fs from "node:fs";
import data from "./demo-data.json" with {type:"json"}; import {summarize} from "./core.mjs";
http.createServer((req,res)=>{
 if(req.url==="/api/summary"){res.writeHead(200,{"content-type":"application/json"});return res.end(JSON.stringify({summary:summarize(data),subscriptions:data}));}
 res.writeHead(200,{"content-type":"text/html"});res.end(fs.readFileSync(new URL("../public/index.html",import.meta.url)));
}).listen(process.env.PORT||8787,()=>console.log("http://localhost:"+(process.env.PORT||8787)));
