const {contextBridge,ipcRenderer}=require('electron');contextBridge.exposeInMainWorld('desktop',{sair:()=>ipcRenderer.send('sair'),ecra:()=>ipcRenderer.send('ecra')});
