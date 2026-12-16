const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('torqueElectron', {
  isElectron: true,
  platform: process.platform,

  // OBD2 / ELM327 SerialPort
  obd2: {
    listPorts: () => ipcRenderer.invoke('obd2:list-ports'),
    connect: (portPath, baudRate = 38400) =>
      ipcRenderer.invoke('obd2:connect', { portPath, baudRate }),
    sendCommand: (command) => ipcRenderer.invoke('obd2:send-command', command),
    disconnect: () => ipcRenderer.invoke('obd2:disconnect'),
    onData: (callback) => {
      const listener = (_event, data) => callback(data);
      ipcRenderer.on('obd2:data', listener);
      return () => ipcRenderer.removeListener('obd2:data', listener);
    },
    onError: (callback) => {
      const listener = (_event, err) => callback(err);
      ipcRenderer.on('obd2:error', listener);
      return () => ipcRenderer.removeListener('obd2:error', listener);
    },
  },

  // NF-e XML Import
  nfe: {
    importXml: () => ipcRenderer.invoke('nfe:import-xml'),
  },

  // Local Backup & Print
  backup: {
    exportJson: (jsonString) => ipcRenderer.invoke('backup:export', jsonString),
    importJson: () => ipcRenderer.invoke('backup:import'),
  },

  print: () => ipcRenderer.invoke('app:print'),
});
