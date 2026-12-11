const http=require('http'),fs=require('fs'),crypto=require('crypto'),path=require('path');
const tasks=require('./tasks.json'); const QRCode=require('qrcode');
const file=process.env.DATA_FILE||path.join(__dirname,'state.json');
let state=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};
function save(){fs.writeFileSync(file+'.tmp',JSON.stringify(state));fs.renameSync(file+'.tmp',file)}
const admin=process.env.ADMIN_KEY||'';
function json(res,data,status=200){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost');
 if(req.method==='GET'&&u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(fs.readFileSync(path.join(__dirname,'index.html')))}
 if(req.method==='GET'&&u.pathname==='/qr'){const origin=process.env.PUBLIC_URL||`${req.headers['x-forwarded-proto']||'http'}://${req.headers.host}`;const svg=await QRCode.toString(origin.replace(/\/$/,'')+'/',{type:'svg',width:400,margin:4});res.writeHead(200,{'Content-Type':'image/svg+xml'});return res.end(svg)}
 if(req.method==='GET'&&u.pathname==='/status'){return json(res,{total:tasks.length,assigned:Object.keys(state).length,done:Object.values(state).filter(x=>x.done).length})}
 if(req.method==='POST'&&['/claim','/done'].includes(u.pathname)){
 let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>2048)return json(res,{error:'For stor forespørsel'},413)}
 const {id}=JSON.parse(raw);if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))return json(res,{error:'Ugyldig kode'},400);
 if(u.pathname==='/claim'&&!state[id]){const used=new Set(Object.values(state).map(x=>x.task));const free=tasks.map((_,i)=>i).filter(i=>!used.has(i));if(!free.length)return json(res,{error:'Alle oppdrag er delt ut.'},409);state[id]={task:free[crypto.randomInt(free.length)],done:false};save()}
 if(!state[id])return json(res,{error:'Ingen oppgave funnet'},404);
 if(u.pathname==='/done'){state[id].done=true;save()}
 return json(res,{number:state[id].task+1,task:tasks[state[id].task],done:state[id].done});}
 if(req.method==='POST'&&u.pathname==='/reset'){if(!admin||req.headers.authorization!==`Bearer ${admin}`)return json(res,{error:'Ingen tilgang'},403);state={};save();return json(res,{ok:true})}
 json(res,{error:'Ikke funnet'},404);
 }catch(e){console.error(e);json(res,{error:'Noe gikk galt. Prøv igjen.'},500)}}).listen(process.env.PORT||3000,'0.0.0.0');
