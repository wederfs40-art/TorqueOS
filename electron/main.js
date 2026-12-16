const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { XMLParser } = require('fast-xml-parser');

let mainWindow = null;
let activeSerialPort = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'TorqueOS — Gestão Automotiva & Diagnóstico OBD2',
    backgroundColor: '#0F172A',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  const startUrl = isDev
    ? 'http://localhost:3000'
    : `file://${path.join(__dirname, '../out/index.html')}`;

  mainWindow.loadURL(startUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (activeSerialPort && activeSerialPort.isOpen) {
    activeSerialPort.close();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// ============================================================================
// IPC: OBD2 / ELM327 SerialPort (Windows COM / USB / Bluetooth)
// ============================================================================
ipcMain.handle('obd2:list-ports', async () => {
  try {
    const { SerialPort } = require('serialport');
    const ports = await SerialPort.list();
    return {
      ok: true,
      ports: ports.map((p) => ({
        path: p.path,
        manufacturer: p.manufacturer || 'Desconhecido',
        friendlyName: p.friendlyName || p.path,
        vendorId: p.vendorId,
        productId: p.productId,
      })),
    };
  } catch (err) {
    return {
      ok: false,
      error: `SerialPort indisponível: ${err.message}`,
      ports: [],
    };
  }
});

ipcMain.handle('obd2:connect', async (_event, { portPath, baudRate = 38400 }) => {
  try {
    const { SerialPort } = require('serialport');

    if (activeSerialPort && activeSerialPort.isOpen) {
      await new Promise((resolve) => activeSerialPort.close(() => resolve()));
    }

    activeSerialPort = new SerialPort({
      path: portPath,
      baudRate,
      autoOpen: false,
    });

    await new Promise((resolve, reject) => {
      activeSerialPort.open((err) => (err ? reject(err) : resolve()));
    });

    let buffer = '';
    activeSerialPort.on('data', (chunk) => {
      buffer += chunk.toString('ascii');
      if (buffer.includes('>')) {
        const clean = buffer.replace(/>/g, '').trim();
        buffer = '';
        if (mainWindow) {
          mainWindow.webContents.send('obd2:data', clean);
        }
      }
    });

    activeSerialPort.on('error', (err) => {
      if (mainWindow) {
        mainWindow.webContents.send('obd2:error', err.message);
      }
    });

    return { ok: true, portPath, baudRate };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('obd2:send-command', async (_event, command) => {
  if (!activeSerialPort || !activeSerialPort.isOpen) {
    return { ok: false, error: 'Nenhuma porta serial OBD2 conectada.' };
  }

  return new Promise((resolve) => {
    const formatted = command.trim() + '\r';
    let responseBuffer = '';
    const timeout = setTimeout(() => {
      activeSerialPort.removeListener('data', onData);
      resolve({ ok: false, error: 'Timeout aguardando resposta da ECU/ELM327.' });
    }, 3000);

    const onData = (chunk) => {
      responseBuffer += chunk.toString('ascii');
      if (responseBuffer.includes('>')) {
        clearTimeout(timeout);
        activeSerialPort.removeListener('data', onData);
        resolve({
          ok: true,
          raw: responseBuffer.replace(/>/g, '').trim(),
        });
      }
    };

    activeSerialPort.on('data', onData);
    activeSerialPort.write(formatted, (err) => {
      if (err) {
        clearTimeout(timeout);
        activeSerialPort.removeListener('data', onData);
        resolve({ ok: false, error: err.message });
      }
    });
  });
});

ipcMain.handle('obd2:disconnect', async () => {
  if (activeSerialPort && activeSerialPort.isOpen) {
    await new Promise((resolve) => activeSerialPort.close(() => resolve()));
    activeSerialPort = null;
  }
  return { ok: true };
});

// ============================================================================
// IPC: Leitura de XML de NF-e (Importação de Estoque)
// ============================================================================
ipcMain.handle('nfe:import-xml', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Selecionar XML da NF-e de Peças',
    filters: [{ name: 'Arquivos XML NF-e', extensions: ['xml'] }],
    properties: ['openFile'],
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { ok: false, canceled: true };
  }

  try {
    const xmlContent = fs.readFileSync(result.filePaths[0], 'utf-8');
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
    const parsed = parser.parse(xmlContent);

    const nfeProc = parsed.nfeProc || parsed;
    const infNFe = nfeProc?.NFe?.infNFe;
    if (!infNFe) {
      return { ok: false, error: 'Arquivo XML não possui estrutura válida de NF-e.' };
    }

    const emit = infNFe.emit || {};
    const detList = Array.isArray(infNFe.det) ? infNFe.det : infNFe.det ? [infNFe.det] : [];

    const items = detList.map((det) => {
      const prod = det.prod || {};
      return {
        codigoFornecedor: String(prod.cProd || ''),
        ean: String(prod.cEAN || ''),
        descricao: String(prod.xProd || ''),
        ncm: String(prod.NCM || ''),
        unidade: String(prod.uCom || 'UN'),
        quantidade: Number(prod.qCom || 0),
        valorUnitario: Number(prod.vUnCom || 0),
        valorTotal: Number(prod.vProd || 0),
      };
    });

    return {
      ok: true,
      nfeNumero: infNFe.ide?.nNF || '',
      chaveAcesso: infNFe['@_Id']?.replace('NFe', '') || '',
      fornecedor: {
        cnpj: String(emit.CNPJ || ''),
        nome: String(emit.xNome || ''),
      },
      items,
    };
  } catch (err) {
    return { ok: false, error: `Erro ao ler XML NF-e: ${err.message}` };
  }
});

// ============================================================================
// IPC: Backup Local (Exportar / Restaurar JSON) & Impressão Direta
// ============================================================================
ipcMain.handle('backup:export', async (_event, jsonString) => {
  const dateStr = new Date().toISOString().slice(0, 10);
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Salvar Backup Local do TorqueOS',
    defaultPath: `torqueos-backup-${dateStr}.json`,
    filters: [{ name: 'Backup TorqueOS (JSON)', extensions: ['json'] }],
  });

  if (result.canceled || !result.filePath) {
    return { ok: false, canceled: true };
  }

  try {
    fs.writeFileSync(result.filePath, jsonString, 'utf-8');
    return { ok: true, filePath: result.filePath };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('backup:import', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Restaurar Backup Local do TorqueOS',
    filters: [{ name: 'Backup TorqueOS (JSON)', extensions: ['json'] }],
    properties: ['openFile'],
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { ok: false, canceled: true };
  }

  try {
    const content = fs.readFileSync(result.filePaths[0], 'utf-8');
    return { ok: true, content };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('app:print', async () => {
  if (!mainWindow) return { ok: false };
  mainWindow.webContents.print({ silent: false, printBackground: true });
  return { ok: true };
});
