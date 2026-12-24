const {app,BrowserWindow,protocol,ipcMain,Menu,shell}=require('electron');const path=require('path'),fs=require('fs');
const RAIZ=path.join(__dirname,'..','app');
protocol.registerSchemesAsPrivileged([{scheme:'jogo',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
app.commandLine.appendSwitch('ignore-gpu-blocklist');app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');app.commandLine.appendSwitch('force_high_performance_gpu');
const TIPOS={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'};
let win;if(!app.requestSingleInstanceLock())app.quit();else{app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
app.whenReady().then(()=>{Menu.setApplicationMenu(null);
 protocol.handle('jogo',async r=>{const f=path.normalize(path.join(RAIZ,decodeURIComponent(new URL(r.url).pathname)));if(!f.startsWith(RAIZ+path.sep))return new Response('',{status:403});try{return new Response(await fs.promises.readFile(f),{headers:{'content-type':TIPOS[path.extname(f)]||'application/octet-stream'}})}catch{return new Response('',{status:404})}});
 win=new BrowserWindow({width:1440,height:860,minWidth:1000,minHeight:640,backgroundColor:'#05080f',title:'Impérios em Guerra',icon:path.join(RAIZ,'assets','icone.png'),show:false,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:false}});
 let visto=false;const mostrar=()=>{if(!visto){visto=true;win.maximize();win.show()}};win.once('ready-to-show',mostrar);setTimeout(mostrar,5000);win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());
 win.webContents.on('before-input-event',(e,i)=>{if(i.type==='keyDown'&&i.key==='F11'){win.setFullScreen(!win.isFullScreen());e.preventDefault()}if(i.type==='keyDown'&&i.key==='F12'&&i.control)win.webContents.toggleDevTools()});
 win.loadURL('jogo://app/index.html'+(process.env.IMPERIOS_ARGS||''));
 if(process.env.IMPERIOS_TESTE)setTimeout(async()=>{try{const estado=await win.webContents.executeJavaScript('JSON.stringify(window.jogoEstado?window.jogoEstado():{erro:"sem estado"})');fs.writeFileSync(process.env.IMPERIOS_TESTE+'.json',estado);const img=await win.webContents.capturePage();fs.writeFileSync(process.env.IMPERIOS_TESTE+'.png',img.toPNG())}catch(e){fs.writeFileSync(process.env.IMPERIOS_TESTE+'.json',String(e))}app.quit()},+(process.env.IMPERIOS_ESPERA||30000))});
ipcMain.on('sair',()=>app.quit());ipcMain.on('ecra',()=>win.setFullScreen(!win.isFullScreen()));app.on('window-all-closed',()=>app.quit())}
