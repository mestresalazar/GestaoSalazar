const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const dotenv = require('dotenv');
const cors = require('cors');
const webpush = require('web-push');
const path = require('path');
const mongoose = require('mongoose');
const conectarDB = require('./config/db');
const User = require('./models/User');
const BatePonto = require('./models/BatePonto');
const ConfigSorteio = require('./models/ConfigSorteio');
const LogAdmin = require('./models/LogAdmin');
const Justificativa = require('./models/Justificativa');
const TurnoCoronel = require('./models/TurnoCoronel');

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config(); // Fallback para diretório atual

// Prevenção contra encerramento inesperado do processo por rejeições ou erros não tratados
process.on('uncaughtException', (err) => {
    console.error('[UNCAUGHT EXCEPTION PREVENTED]:', err);
});
process.on('unhandledRejection', (reason, promise) => {
    console.error('[UNHANDLED REJECTION PREVENTED]:', reason);
});

conectarDB();

const publicVapidKey = process.env.VAPID_PUBLIC_KEY || 'BE5CpajXiRi74CjMe6B0ooSqHupNpbsu1otJVlH5t0t5h6tVJmL8PTVGlkSTPWIdAlIwra6WjFsTcy9sBgii8wQ';
const privateVapidKey = process.env.VAPID_PRIVATE_KEY || 'zpTFhXUSrW9O8iuzIMZ_-_322JymestIXnunAraP65M';

try {
    webpush.setVapidDetails(
        'mailto:rafael.limaaypa@gmail.com',
        publicVapidKey,
        privateVapidKey
    );
    console.log("Chaves VAPID configuradas com sucesso!");
} catch (e) {
    console.error("Erro ao configurar VAPID keys:", e);
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE"]
  }
});

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cors());

// Limitador de requisições flexível em memória para evitar bloqueios 429 em cascata e vazamento de RAM
const historicoRequisicoesIp = new Map();
setInterval(() => {
    const agora = Date.now();
    for (const [ip, reg] of historicoRequisicoesIp.entries()) {
        if (agora > reg.resetEm) historicoRequisicoesIp.delete(ip);
    }
}, 300000);

function rateLimiterSeguro(maxPorJanela = 360, janelaMs = 60000) {
    return (req, res, next) => {
        const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
        const agora = Date.now();
        const registro = historicoRequisicoesIp.get(ip) || { contagem: 0, resetEm: agora + janelaMs };

        if (agora > registro.resetEm) {
            registro.contagem = 0;
            registro.resetEm = agora + janelaMs;
        }

        registro.contagem++;
        historicoRequisicoesIp.set(ip, registro);

        if (registro.contagem > maxPorJanela) {
            const esperaSegundos = Math.max(1, Math.ceil((registro.resetEm - agora) / 1000));
            res.setHeader('Retry-After', esperaSegundos);
            return res.status(429).json({
                success: false,
                message: `Muitas requisições em curto intervalo. Aguarde ${esperaSegundos} segundos antes de tentar novamente.`
            });
        }
        next();
    };
}
app.use('/api/', rateLimiterSeguro(1200, 60000));

app.use(express.static(__dirname));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/manifest.json', (req, res) => {
    res.setHeader('Content-Type', 'application/manifest+json');
    res.sendFile(path.join(__dirname, 'public', 'manifest.json'));
});

// Ícones dinâmicos do PWA com margem segura centralizada (Maskable Safe-Zone) e padrão tático escuro
function gerarSvgIconeSalazar(tamanho = 512) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${tamanho}" height="${tamanho}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="50%" stop-color="#070d16"/>
      <stop offset="100%" stop-color="#020617"/>
    </linearGradient>
    <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="50%" stop-color="#0284c7"/>
      <stop offset="100%" stop-color="#0369a1"/>
    </linearGradient>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fde047"/>
      <stop offset="100%" stop-color="#ca8a04"/>
    </linearGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="4" stdDeviation="8" flood-color="#38bdf8" flood-opacity="0.5"/>
    </filter>
  </defs>
  <rect width="512" height="512" fill="url(#bgGrad)"/>
  <rect x="16" y="16" width="480" height="480" rx="48" fill="none" stroke="rgba(56, 189, 248, 0.25)" stroke-width="4"/>
  <!-- Margem segura centralizada (Maskable Safe Zone: 80% do canvas = 410px centralizados) -->
  <g transform="translate(256, 256)" filter="url(#glow)">
    <!-- Escudo Tático -->
    <path d="M 0,-150 L 130,-90 L 130,30 C 130,120 70,175 0,205 C -70,175 -130,120 -130,30 L -130,-90 Z" fill="url(#shieldGrad)" stroke="#38bdf8" stroke-width="8"/>
    <!-- Detalhe Interno do Escudo -->
    <path d="M 0,-130 L 110,-80 L 110,25 C 110,105 60,155 0,182 C -60,155 -110,105 -110,25 L -110,-80 Z" fill="#070d16" opacity="0.85"/>
    <!-- Emblema Militar "S" -->
    <text x="0" y="45" font-family="'Inter', -apple-system, sans-serif" font-size="140" font-weight="900" fill="url(#goldGrad)" text-anchor="middle" letter-spacing="-2">S</text>
    <!-- Estrelas de Patente -->
    <polygon points="0,-105 8,-90 25,-90 12,-78 17,-62 0,-72 -17,-62 -12,-78 -25,-90 -8,-90" fill="#fde047"/>
  </g>
</svg>`;
}

// Rota segura para servir o GIF da Glock com suporte a caminhos diretos, espaços e aliases
app.get(['/mac-glock.gif', '/assets/mac-glock.gif', '/glock.gif'], (req, res) => {
    const fs = require('fs');
    const directPaths = [
        path.join(__dirname, 'public', 'mac-glock.gif'),
        path.join(__dirname, 'public', 'assets', 'mac-glock.gif'),
        path.join(__dirname, 'assets', 'mac-glock.gif'),
        path.join(__dirname, 'mac-glock.gif')
    ];

    for (const directPath of directPaths) {
        if (fs.existsSync(directPath)) {
            res.setHeader('Content-Type', 'image/gif');
            res.setHeader('Cache-Control', 'public, max-age=86400');
            return res.sendFile(directPath);
        }
    }

    const possibleDirs = [
        path.join(__dirname, 'public'),
        path.join(__dirname, 'public', 'assets'),
        path.join(__dirname, 'assets'),
        __dirname
    ];
    for (const dir of possibleDirs) {
        if (fs.existsSync(dir)) {
            try {
                const files = fs.readdirSync(dir);
                const found = files.find(f => (f.toLowerCase().includes('glock') || f.toLowerCase().includes('mac')) && f.toLowerCase().endsWith('.gif'));
                if (found) {
                    res.setHeader('Content-Type', 'image/gif');
                    res.setHeader('Cache-Control', 'public, max-age=86400');
                    return res.sendFile(path.join(dir, found));
                }
            } catch (e) {}
        }
    }

    // Fallback caso o arquivo ainda não esteja pronto
    const fallbackIcon = path.join(__dirname, 'public', 'icons', 'icon-192.png');
    if (fs.existsSync(fallbackIcon)) {
        res.setHeader('Content-Type', 'image/svg+xml');
        return res.sendFile(fallbackIcon);
    }
    res.status(404).send('GIF não encontrado');
});

// Gerador procedural de PNG binário autêntico para validação do PWABuilder e ícones de app nativos
const zlib = require('zlib');

function crc32Buffer(buf) {
    let table = crc32Buffer.table;
    if (!table) {
        table = new Int32Array(256);
        for (let i = 0; i < 256; i++) {
            let c = i;
            for (let j = 0; j < 8; j++) {
                c = (c & 1) ? (-306674912 ^ (c >>> 1)) : (c >>> 1);
            }
            table[i] = c;
        }
        crc32Buffer.table = table;
    }
    let crc = -1;
    for (let i = 0; i < buf.length; i++) {
        crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
    }
    return (crc ^ -1) >>> 0;
}

function criarChunkPng(type, data) {
    const typeBuf = Buffer.from(type, 'ascii');
    const len = data.length;
    const chunk = Buffer.alloc(8 + len + 4);
    chunk.writeUInt32BE(len, 0);
    typeBuf.copy(chunk, 4);
    data.copy(chunk, 8);
    const crcTarget = Buffer.concat([typeBuf, data]);
    const crcVal = crc32Buffer(crcTarget);
    chunk.writeUInt32BE(crcVal, 8 + len);
    return chunk;
}

const cachePngIcons = {};

function gerarPngIconeBuffer(tamanho = 192) {
    if (cachePngIcons[tamanho]) return cachePngIcons[tamanho];

    const width = tamanho;
    const height = tamanho;
    const rawData = Buffer.alloc(height * (1 + width * 4));
    let offset = 0;

    for (let y = 0; y < height; y++) {
        rawData[offset++] = 0; // Filter type None
        for (let x = 0; x < width; x++) {
            const distCentroX = Math.abs(x - width / 2);
            const distCentroY = Math.abs(y - height / 2);
            const borda = Math.floor(width * 0.08);

            const naBorda = (x >= borda && x <= width - borda && (y === borda || y === height - borda)) ||
                            (y >= borda && y <= height - borda && (x === borda || x === width - borda));

            const raioEscudo = width * 0.32;
            const dentroEscudo = (distCentroX < raioEscudo && distCentroY < raioEscudo);

            if (naBorda) {
                // Vermelho tático #ef4444
                rawData[offset++] = 239; rawData[offset++] = 68; rawData[offset++] = 68; rawData[offset++] = 255;
            } else if (dentroEscudo) {
                // Núcleo tático #dc2626
                rawData[offset++] = 220; rawData[offset++] = 38; rawData[offset++] = 38; rawData[offset++] = 255;
            } else {
                // Fundo escuro #07090f
                rawData[offset++] = 7; rawData[offset++] = 9; rawData[offset++] = 15; rawData[offset++] = 255;
            }
        }
    }

    const idatData = zlib.deflateSync(rawData);
    const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

    const ihdrBuf = Buffer.alloc(13);
    ihdrBuf.writeUInt32BE(width, 0);
    ihdrBuf.writeUInt32BE(height, 4);
    ihdrBuf[8] = 8; // 8 bits per channel
    ihdrBuf[9] = 6; // RGBA
    ihdrBuf[10] = 0; // Deflate
    ihdrBuf[11] = 0; // Default filter
    ihdrBuf[12] = 0; // Non-interlaced

    const ihdrChunk = criarChunkPng('IHDR', ihdrBuf);
    const idatChunk = criarChunkPng('IDAT', idatData);
    const iendChunk = criarChunkPng('IEND', Buffer.alloc(0));

    const finalBuffer = Buffer.concat([sig, ihdrChunk, idatChunk, iendChunk]);
    cachePngIcons[tamanho] = finalBuffer;
    return finalBuffer;
}

app.get(['/icons/salazar-shield.svg', '/icons/salazar-logo.svg', '/icons/salazar-s.svg', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png', '/apple-touch-icon.png'], (req, res) => {
    const fs = require('fs');
    const localShieldPng = path.join(__dirname, 'public', 'icons', 'salazar-shield.png');
    if (req.path.endsWith('.png') && fs.existsSync(localShieldPng) && fs.statSync(localShieldPng).size > 1000) {
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.sendFile(localShieldPng);
    }
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(gerarSvgIconeSalazar(512));
});

// Helper para localizar arquivo APK real e válido (maior que 100 KB)
function obterCaminhoApkValido() {
    const fs = require('fs');
    const possiveisCaminhos = [
        process.env.APK_FILE_PATH,
        path.join(__dirname, 'public', 'downloads', 'salazar.apk'),
        path.join(__dirname, 'public', 'salazar.apk'),
        path.join(__dirname, 'public', 'app.apk'),
        path.join(__dirname, 'app.apk'),
        path.join(__dirname, 'downloads', 'salazar.apk')
    ].filter(Boolean);

    for (const p of possiveisCaminhos) {
        try {
            if (fs.existsSync(p)) {
                const stats = fs.statSync(p);
                // Arquivo APK Android real e válido possui no mínimo > 100 KB (102.400 bytes)
                if (stats.isFile() && stats.size > 102400) {
                    return { caminho: p, tamanho: stats.size };
                }
            }
        } catch (e) {}
    }
    return null;
}

// Endpoint para o frontend consultar a existência prévia de APK real
app.get('/api/app/status-apk', (req, res) => {
    const apkValido = obterCaminhoApkValido();
    if (apkValido) {
        return res.json({ success: true, disponivel: true, tamanho: apkValido.tamanho });
    }
    if (process.env.APK_DOWNLOAD_URL) {
        return res.json({ success: true, disponivel: true, urlExterna: true });
    }
    res.json({ success: true, disponivel: false });
});

// Rota de Download do APK Android (serve apenas arquivos válidos e reais)
app.get(['/app.apk', '/salazar.apk', '/downloads/salazar.apk', '/api/app/download-apk'], (req, res) => {
    const apkValido = obterCaminhoApkValido();

    if (apkValido) {
        return res.download(apkValido.caminho, 'Salazar_Operacional.apk');
    }

    if (process.env.APK_DOWNLOAD_URL) {
        return res.redirect(process.env.APK_DOWNLOAD_URL);
    }

    // Limpa preventivamente arquivo mock minúsculo se existir no diretório
    try {
        const fs = require('fs');
        const mockApk = path.join(__dirname, 'public', 'downloads', 'salazar.apk');
        if (fs.existsSync(mockApk)) {
            const stats = fs.statSync(mockApk);
            if (stats.size < 102400) {
                fs.unlinkSync(mockApk);
            }
        }
    } catch (e) {}

    res.status(404).json({
        success: false,
        message: 'O pacote .APK compilado ainda não está publicado no servidor. Instale o aplicativo diretamente pela tela inicial (PWA).'
    });
});

app.get('/sw.js', (req, res) => {
    res.setHeader('Content-Type', 'application/javascript');
    res.sendFile(path.join(__dirname, 'public', 'sw.js'));
});

// Endpoint para fornecer a chave pública VAPID ao frontend
app.get('/api/push-public-key', (req, res) => {
    res.json({ success: true, publicKey: publicVapidKey });
});

// Endpoint seguro para verificar saúde da conexão com o MongoDB
app.get('/api/db-status', (req, res) => {
    const estados = { 0: 'desconectado', 1: 'conectado', 2: 'conectando', 3: 'desconectando' };
    const estadoAtual = mongoose.connection.readyState;
    res.json({
        success: estadoAtual === 1,
        estado: estados[estadoAtual] || 'desconhecido',
        codigoEstado: estadoAtual,
        host: mongoose.connection.host || null,
        mensagem: estadoAtual === 1 ? 'Conexão ativa com o banco de dados.' : 'Banco de dados não está conectado no momento.'
    });
});

// --- ROTINA ATÔMICA DE PURGA PARA ELIMINAR O LIMITE DE 16MB DO MONGODB (CODE 10334) ---
async function limparDocumentoUsuarioSobrecarga(userId) {
    try {
        const usuario = await User.findById(userId, 'historicoTurnos historicoMissoes caixaEntrada comprovantesTurnoAtivo').lean();
        if (!usuario) return;

        const updateSet = {};

        // 1. Poda notificações antigas
        if (Array.isArray(usuario.caixaEntrada) && usuario.caixaEntrada.length > 20) {
            updateSet.caixaEntrada = usuario.caixaEntrada.slice(-20);
        }

        // 2. Remove base64 pesados de turnos antigos (mantém imagem apenas nos 4 mais recentes)
        if (Array.isArray(usuario.historicoTurnos) && usuario.historicoTurnos.length > 0) {
            updateSet.historicoTurnos = usuario.historicoTurnos.slice(-35).map((t, idx, arr) => {
                const ehMuitoRecente = idx >= arr.length - 4;
                return {
                    data: t.data || new Date(),
                    duracao: t.duracao || '00:00:00',
                    manual: !!t.manual,
                    fotoComprovante: (ehMuitoRecente && t.fotoComprovante && t.fotoComprovante.length < 200000) ? t.fotoComprovante : (t.fotoComprovante ? 'Comprovante arquivado' : ''),
                    comprovantesVerificacao: (ehMuitoRecente && Array.isArray(t.comprovantesVerificacao)) ? t.comprovantesVerificacao.slice(-3) : []
                };
            });
        }

        // 3. Remove base64 pesados de missões antigas
        if (Array.isArray(usuario.historicoMissoes) && usuario.historicoMissoes.length > 0) {
            updateSet.historicoMissoes = usuario.historicoMissoes.slice(-15).map((m, idx, arr) => {
                const ehRecente = idx >= arr.length - 3;
                return {
                    data: m.data || new Date(),
                    ciclo: m.ciclo || 'Atual',
                    motivo: m.motivo || 'Missão',
                    comprovante: (ehRecente && m.comprovante && m.comprovante.length < 200000) ? m.comprovante : (m.comprovante ? 'Comprovante arquivado' : '')
                };
            });
        }

        if (Array.isArray(usuario.comprovantesTurnoAtivo) && usuario.comprovantesTurnoAtivo.length > 6) {
            updateSet.comprovantesTurnoAtivo = usuario.comprovantesTurnoAtivo.slice(-6);
        }

        await User.updateOne({ _id: userId }, { $set: updateSet });
    } catch (errLimpeza) {
        console.error("Aviso ao executar purga atômica:", errLimpeza.message);
        try {
            await User.updateOne(
                { _id: userId },
                {
                    $set: {
                        fotoComprovanteAtiva: '',
                        caixaEntrada: [],
                        comprovantesTurnoAtivo: []
                    }
                }
            );
        } catch (e) {}
    }
}

// --- SISTEMA UNIFICADO DE NOTIFICAÇÃO INDIVIDUAL COM ESCOPO ESTRITO ---
async function enviarNotificacaoMembro(membroIdOuNick, { titulo, mensagem, tag, url }) {
    try {
        let query = { _id: membroIdOuNick };
        if (!String(membroIdOuNick).match(/^[0-9a-fA-F]{24}$/)) {
            query = { nickname: new RegExp('^' + escaparRegex(String(membroIdOuNick).trim()) + '$', 'i') };
        }

        const membro = await User.findOne(query, '_id nickname pushSubscription').lean();
        if (!membro) return;

        const notifObj = {
            titulo: titulo || 'Notificação Operacional',
            mensagem: mensagem || '',
            data: new Date()
        };

        // Salva na caixa de entrada individual do membro com histórico controlado
        await User.updateOne(
            { _id: membro._id },
            {
                $push: {
                    caixaEntrada: {
                        $each: [notifObj],
                        $slice: -25
                    }
                }
            }
        );

        const tagFinal = tag || ('notif_' + Date.now());

        // Dispara Web Push exclusivo para este membro se possuir subscrição ativa
        if (membro.pushSubscription && membro.pushSubscription.endpoint) {
            const corpoFormatado = notifObj.mensagem
                .replace(/<br\s*\/?>/gi, '\n')
                .replace(/&nbsp;/gi, ' ')
                .replace(/<[^>]*>?/gm, '')
                .trim();

            const pushPayload = JSON.stringify({
                id: tagFinal,
                tag: tagFinal,
                title: notifObj.titulo,
                body: corpoFormatado,
                icon: '/icons/salazar-shield.svg',
                badge: '/icons/salazar-shield.svg',
                url: url || '/dashboard.html'
            });

            webpush.sendNotification(membro.pushSubscription, pushPayload).catch(async (err) => {
                if (err.statusCode === 410 || err.statusCode === 404) {
                    await User.updateOne({ _id: membro._id }, { $unset: { pushSubscription: 1 } });
                }
            });
        }

        // Emite evento em tempo real via Socket.IO para o cliente do membro
        io.emit('notificacao_individual', {
            nickname: membro.nickname.toLowerCase().trim(),
            titulo: notifObj.titulo,
            mensagem: notifObj.mensagem,
            tag: tagFinal
        });
    } catch (e) {
        console.error("Erro ao enviar notificação individual ao membro:", e);
    }
}

async function registarLogAdmin(autor, acao, detalhes) {
    try {
        await LogAdmin.create({
            autor: autor || 'Sistema',
            acao: acao,
            detalhes: detalhes,
            data: new Date()
        });
        io.emit('atualizar_logs_admin');
    } catch (e) {
        console.error("Erro ao gravar log admin:", e);
    }
}

function converterDuracaoParaSegundos(duracaoStr) {
  if (!duracaoStr) return 0;
  const partes = String(duracaoStr).split(':');
  if (partes.length !== 3) return 0;
  return (parseInt(partes[0], 10) * 3600) + (parseInt(partes[1], 10) * 60) + parseInt(partes[2], 10);
}

function escaparRegex(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function converterSegundosParaDuracao(segundosTotais) {
  const segundosSeguros = Math.max(0, parseInt(segundosTotais, 10) || 0);
  const horas = String(Math.floor(segundosSeguros / 3600)).padStart(2, '0');
  const minutos = String(Math.floor((segundosSeguros % 3600) / 60)).padStart(2, '0');
  const segundos = String(segundosSeguros % 60).padStart(2, '0');
  return `${horas}:${minutos}:${segundos}`;
}

// Helper oficial para o fuso horário regulamentar de Brasília (America/Sao_Paulo / UTC-3)
function obterComponentesBrasilia(dateObj = new Date()) {
    const d = new Date(dateObj);
    const formatador = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    });
    const partes = formatador.formatToParts(d);
    const mapa = {};
    for (const p of partes) mapa[p.type] = p.value;
    return {
        ano: parseInt(mapa.year, 10),
        mes: parseInt(mapa.month, 10),
        dia: parseInt(mapa.day, 10),
        hora: parseInt(mapa.hour === '24' ? '0' : mapa.hour, 10),
        minuto: parseInt(mapa.minute, 10),
        segundo: parseInt(mapa.second, 10)
    };
}

const obterComponentesRecife = obterComponentesBrasilia;

function obterDataEmBrasil(timestamp = Date.now()) {
    const comp = obterComponentesBrasilia(new Date(timestamp));
    return new Date(Date.UTC(comp.ano, comp.mes - 1, comp.dia, comp.hora, comp.minuto, comp.segundo));
}

function horaBrasiliaEstaNaJanelaTurno(dateObj = new Date()) {
    const comp = obterComponentesBrasilia(dateObj);
    const hora = comp.hora;
    const minuto = comp.minuto;
    // Janela oficial de Brasília (America/Sao_Paulo): 17:00:00 até 02:00:00
    if (hora >= 17 && hora <= 23) return true;
    if (hora >= 0 && hora < 2) return true;
    if (hora === 2 && minuto === 0 && comp.segundo === 0) return true;
    return false;
}

const horaRecifeEstaNaJanelaTurno = horaBrasiliaEstaNaJanelaTurno;

function obterEtapaHorarioBrasilia(dateObj = new Date()) {
    const comp = obterComponentesBrasilia(dateObj);
    const hora = comp.hora;
    const minuto = comp.minuto;
    // Etapa 1: 17h às 20h
    if (hora >= 17 && hora < 20) return 1;
    // Etapa 2: 20h às 23h
    if (hora >= 20 && hora < 23) return 2;
    // Etapa 3: 23h às 02h (sem contabilizar após 02:00)
    if (hora === 23 || hora === 0 || hora === 1 || (hora === 2 && minuto === 0)) return 3;
    return null;
}

function obterDataCicloBrasil(timestamp = Date.now()) {
    const comp = obterComponentesBrasilia(new Date(timestamp));
    const d = new Date(Date.UTC(comp.ano, comp.mes - 1, comp.dia, 12, 0, 0, 0));
    // Ciclo diário oficial de plantão vai das 17h às 02h de Brasília
    if (comp.hora < 2 || (comp.hora === 2 && comp.minuto === 0 && comp.segundo === 0)) {
        d.setUTCDate(d.getUTCDate() - 1);
    }
    return d.toISOString().split('T')[0];
}

// Retorna o timestamp exato do encerramento regulamentar (02:00:00 America/Sao_Paulo = 05:00:00 UTC)
function obterTimestampLimite02hBrasilia(inicioMs) {
    const comp = obterComponentesBrasilia(new Date(inicioMs));
    let ano = comp.ano;
    let mes = comp.mes;
    let dia = comp.dia;

    if (comp.hora >= 17) {
        return new Date(Date.UTC(ano, mes - 1, dia + 1, 5, 0, 0, 0)).getTime();
    } else if (comp.hora < 2) {
        return new Date(Date.UTC(ano, mes - 1, dia, 5, 0, 0, 0)).getTime();
    } else {
        return new Date(Date.UTC(ano, mes - 1, dia, 5, 0, 0, 0)).getTime();
    }
}

const obterTimestampLimite02hRecife = obterTimestampLimite02hBrasilia;

function calcularSegundosValidosNoHorario(inicioTimestamp, fimTimestamp = Date.now()) {
    const inicioMs = typeof inicioTimestamp === 'number' ? inicioTimestamp : new Date(inicioTimestamp).getTime();
    const fimMs = typeof fimTimestamp === 'number' ? fimTimestamp : new Date(fimTimestamp).getTime();
    if (isNaN(inicioMs) || isNaN(fimMs) || fimMs <= inicioMs) return 0;

    return Math.floor((fimMs - inicioMs) / 1000);
}

function turnoEstaNoHorarioPermitido(t) {
    if (!t) return false;
    if (t.manual === true) return true;
    if (!t.data) return false;

    const d = new Date(t.data);
    if (isNaN(d.getTime())) return false;

    return horaBrasiliaEstaNaJanelaTurno(d);
}

function turnoPertenceAoCicloAtual(t) {
    if (!t) return false;
    if (t.manual === true) return true;
    if (!t.data) return false;

    const d = new Date(t.data);
    if (isNaN(d.getTime())) return false;

    const cicloAtual = obterDataCicloBrasil(Date.now());
    const cicloTurno = obterDataCicloBrasil(d.getTime());

    return cicloTurno === cicloAtual;
}

// Apura de forma rápida a posição no ranking e o total de segundos de um membro
async function obterPosicaoEResumoRanking(nicknameAlvo) {
    try {
        let dataCorte = null;
        try {
            const configRanking = await ConfigSorteio.collection.findOne({ chave: 'config_ranking_semanal' });
            if (configRanking && configRanking.dataUltimoReset) {
                const ts = new Date(configRanking.dataUltimoReset).getTime();
                if (!isNaN(ts)) dataCorte = ts;
            }
        } catch (eConfig) {}

        const membros = await User.find(
            { $or: [{ 'historicoTurnos.0': { $exists: true } }, { emPlantao: true }] },
            {
                nickname: 1,
                emPlantao: 1,
                estadoTurno: 1,
                inicioPlantao: 1,
                segundosAcumulados: 1,
                'historicoTurnos._id': 1,
                'historicoTurnos.duracao': 1,
                'historicoTurnos.data': 1,
                'historicoTurnos.manual': 1,
                'historicoTurnos.motivoEncerramento': 1,
                'historicoTurnos.segundosTotais': 1
            }
        ).lean();

        const listaRanking = [];
        for (const m of membros) {
            let segs = 0;
            const turnosRaw = Array.isArray(m.historicoTurnos) ? m.historicoTurnos.slice(-40) : [];
            const turnosProcessadosIds = new Set();

            for (const t of turnosRaw) {
                const idTurno = t._id ? String(t._id) : `${t.data}_${t.duracao}`;
                if (turnosProcessadosIds.has(idTurno)) continue;
                turnosProcessadosIds.add(idTurno);

                const dataTurnoMs = t.data ? new Date(t.data).getTime() : 0;
                if (dataCorte && dataTurnoMs > 0 && dataTurnoMs <= dataCorte) continue;

                const ehManualInjetado = t.manual === true ||
                    String(t.motivoEncerramento || '').toLowerCase().includes('mestre');

                if (ehManualInjetado || turnoEstaNoHorarioPermitido(t)) {
                    let segTurno = (typeof t.segundosTotais === 'number' && !isNaN(t.segundosTotais) && t.segundosTotais > 0)
                        ? Math.floor(t.segundosTotais)
                        : (t.duracao ? converterDuracaoParaSegundos(t.duracao) : 0);
                    if (segTurno > 0) segs += segTurno;
                }
            }

            if (m.estadoTurno === 'ativo' && m.inicioPlantao && horaBrasiliaEstaNaJanelaTurno(new Date())) {
                const decorrido = calcularSegundosValidosNoHorario(m.inicioPlantao, Date.now());
                segs += Number(m.segundosAcumulados || 0) + (decorrido > 0 ? decorrido : 0);
            } else if (m.estadoTurno === 'pausado' && m.segundosAcumulados > 0 && horaBrasiliaEstaNaJanelaTurno(new Date())) {
                segs += Number(m.segundosAcumulados || 0);
            }

            if (segs > 0) {
                listaRanking.push({ nickname: String(m.nickname).toLowerCase().trim(), segundos: segs });
            }
        }

        listaRanking.sort((a, b) => b.segundos - a.segundos);
        const nickBusca = String(nicknameAlvo || '').toLowerCase().trim();
        const index = listaRanking.findIndex(r => r.nickname === nickBusca);

        const posicao = index >= 0 ? (index + 1) : (listaRanking.length + 1);
        const totalSegs = index >= 0 ? listaRanking[index].segundos : 0;

        return {
            posicao: `#${posicao}`,
            posicaoNumero: posicao,
            totalSegundos: totalSegs,
            totalFormatado: converterSegundosParaDuracao(totalSegs)
        };
    } catch (e) {
        return { posicao: '#1', posicaoNumero: 1, totalSegundos: 0, totalFormatado: '00:00:00' };
    }
}

// --- ROTAS DE JUSTIFICATIVAS DE MEMBROS ---
app.get('/api/membro/justificativas/:nickname', async (req, res) => {
    try {
        const { nickname } = req.params;
        const justificativas = await Justificativa.find({
            nickname: new RegExp('^' + nickname.trim() + '$', 'i')
        }).sort({ dataCriacao: -1 }).limit(30).lean();

        res.json({ success: true, justificativas });
    } catch (e) {
        console.error("Erro ao listar justificativas do membro:", e);
        res.status(500).json({ success: false, message: 'Erro ao carregar justificativas.' });
    }
});

app.post('/api/membro/justificativa', async (req, res) => {
    try {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({ success: false, message: 'Banco de dados indisponível no momento.' });
        }

        const { nickname, motivo, mensagem } = req.body;
        if (!nickname || !motivo || !mensagem) {
            return res.status(400).json({ success: false, message: 'Preencha o motivo e a descrição da justificativa.' });
        }

        const membro = await User.findOne({ nickname: new RegExp('^' + nickname.trim() + '$', 'i') }, 'cargo').lean();
        const cargoMembro = membro ? (membro.cargo || 'Privado') : 'Privado';

        const novaJustificativa = new Justificativa({
            usuario: membro ? membro._id : null,
            nickname: nickname.trim(),
            cargo: cargoMembro,
            motivo: motivo.trim(),
            mensagem: mensagem.trim(),
            status: 'pendente',
            dataCriacao: new Date()
        });

        await novaJustificativa.save();

        await registarLogAdmin(
            nickname.trim(),
            'Justificativa de Ausência Enviada',
            `Motivo: "${motivo.trim()}". Detalhes: ${mensagem.trim().slice(0, 80)}...`
        );

        io.emit('atualizar_justificativas');
        io.emit('atualizar_status_geral_tropa');

        res.json({
            success: true,
            message: 'Justificativa enviada ao Comando com sucesso!',
            justificativa: novaJustificativa
        });
    } catch (e) {
        console.error("Erro ao enviar justificativa:", e);
        res.status(500).json({ success: false, message: 'Erro ao registar justificativa.' });
    }
});

app.get('/api/admin/justificativas', async (req, res) => {
    try {
        const justificativas = await Justificativa.find().sort({ dataCriacao: -1 }).limit(100).lean();
        res.json({ success: true, justificativas });
    } catch (e) {
        console.error("Erro ao buscar justificativas para ADM:", e);
        res.status(500).json({ success: false, message: 'Erro ao carregar justificativas.' });
    }
});

app.put('/api/admin/justificativa/:id/status', async (req, res) => {
    try {
        const { id } = req.params;
        const { novoStatus, adminNickname, respostaComando } = req.body;

        if (!['pendente', 'aprovada', 'arquivada'].includes(novoStatus)) {
            return res.status(400).json({ success: false, message: 'Status inválido.' });
        }

        const justificativa = await Justificativa.findById(id);
        if (!justificativa) {
            return res.status(404).json({ success: false, message: 'Justificativa não encontrada.' });
        }

        justificativa.status = novoStatus;
        justificativa.analisadoPor = adminNickname || 'Comando';
        justificativa.dataAnalise = new Date();
        if (respostaComando !== undefined) {
            justificativa.respostaComando = respostaComando;
        }

        await justificativa.save();

        // Envia notificação exclusiva para o autor da justificativa
        await enviarNotificacaoMembro(justificativa.nickname, {
            titulo: `📝 Justificativa ${novoStatus.toUpperCase()}`,
            mensagem: `A tua justificativa ("${justificativa.motivo}") foi marcada como <b>${novoStatus.toUpperCase()}</b> por ${adminNickname || 'Comando'}.${respostaComando ? `<br>Observação: ${respostaComando}` : ''}`,
            tag: 'justificativa_' + justificativa._id,
            url: '/dashboard.html'
        });

        await registarLogAdmin(
            adminNickname || 'Comando',
            `Justificativa ${novoStatus.toUpperCase()}`,
            `Justificativa de ${justificativa.nickname} (${justificativa.motivo}) foi definida como ${novoStatus} por ${adminNickname || 'Comando'}.`
        );

        io.emit('atualizar_justificativas');
        io.emit('atualizar_status_geral_tropa');

        res.json({ success: true, message: `Justificativa marcada como ${novoStatus} com sucesso!` });
    } catch (e) {
        console.error("Erro ao atualizar status da justificativa:", e);
        res.status(500).json({ success: false, message: 'Erro ao atualizar status da justificativa.' });
    }
});

// --- ROTAS DO MÓDULO EXCLUSIVO: PLANTÃO / TURNO DE CORONEL (3 HORAS) ---
function ehCargoCoronelOuSuperior(cargo) {
    const c = String(cargo || '').trim().toLowerCase();
    return c.includes('coronel') || c.includes('general') || c.includes('coronel-al') || c.includes('coronel all');
}

// 1. Obter estado atual das 3 vagas e plantões de Coronel (à prova de falhas)
function obterDataCriacaoConta(userDoc) {
    if (!userDoc) return null;
    const cand = userDoc.createdAt || userDoc.dataCriacao || userDoc.criadoEm;
    if (cand && !isNaN(new Date(cand).getTime())) return new Date(cand);
    if (userDoc._id && typeof userDoc._id.getTimestamp === "function") return userDoc._id.getTimestamp();
    return null;
}
function obterDataConclusaoTurno(turnoDoc) {
    if (!turnoDoc) return null;
    const cand = turnoDoc.fimRealEm || (turnoDoc.relatorio && turnoDoc.relatorio.enviadoEm) || turnoDoc.fimPrevistoEm || turnoDoc.dataCriacao;
    if (cand && !isNaN(new Date(cand).getTime())) return new Date(cand);
    return null;
}
function contaCriadaAposConclusaoTurno(userDoc, turnoDoc) {
    if (!turnoDoc || turnoDoc.status !== "concluido") return false;
    const dataConta = obterDataCriacaoConta(userDoc);
    const dataFim = obterDataConclusaoTurno(turnoDoc);
    if (!dataConta || !dataFim) return false;
    return dataConta.getTime() > dataFim.getTime();
}

app.get('/api/coronel/status', async (req, res) => {
    try {
        if (mongoose.connection.readyState !== 1) {
            return res.json({
                success: true,
                vagas: { 1: null, 2: null, 3: null },
                totalAtivos: 0
            });
        }

        const agora = new Date();

        // Tratamento seguro de transição de status para aguardando_relatorio
        try {
            const plantoesEsgotados = await TurnoCoronel.find({
                status: 'ativo',
                fimPrevistoEm: { $lte: agora, $ne: null }
            });

            for (const p of plantoesEsgotados) {
                if (p && p.status !== 'aguardando_relatorio') {
                    p.status = 'aguardando_relatorio';
                    await p.save().catch(errSave => console.warn('Aviso ao salvar plantão esgotado:', errSave.message));
                    io.emit('coronel_aguardando_relatorio', {
                        turnoId: p._id,
                        coronelNickname: p.coronelNickname || 'Coronel',
                        vaga: p.vaga
                    });
                }
            }
        } catch (errP) {
            console.warn("Aviso ao verificar plantões esgotados:", errP.message);
        }

        const plantoesOcupados = await TurnoCoronel.find({
            status: { $in: ['ativo', 'aguardando_relatorio'] }
        }).sort({ vaga: 1 }).lean().catch(() => []);

        const lista = Array.isArray(plantoesOcupados) ? plantoesOcupados : [];

        const vagas = {
            1: lista.find(p => p && p.vaga === 1) || null,
            2: lista.find(p => p && p.vaga === 2) || null,
            3: lista.find(p => p && p.vaga === 3) || null
        };

        res.json({
            success: true,
            vagas,
            totalAtivos: lista.length
        });
    } catch (e) {
        console.error("Aviso recuperado em GET /api/coronel/status:", e);
        res.json({
            success: true,
            vagas: { 1: null, 2: null, 3: null },
            totalAtivos: 0
        });
    }
});

// 2. Assumir plantão de Coronel de 3 horas em uma das 3 vagas
app.post('/api/coronel/assumir', async (req, res) => {
    try {
        const { nickname, vagaDesejada } = req.body;
        if (!nickname) {
            return res.status(400).json({ success: false, message: 'Nickname do membro é obrigatório.' });
        }

        const vagaNum = parseInt(vagaDesejada, 10);
        if (![1, 2, 3].includes(vagaNum)) {
            return res.status(400).json({ success: false, message: 'Selecione uma vaga válida (1, 2 ou 3).' });
        }

        const membro = await User.findOne({ nickname: new RegExp('^' + escaparRegex(String(nickname).trim()) + '$', 'i') }, '_id nickname cargo role').lean();
        if (!membro) {
            return res.status(404).json({ success: false, message: 'Operacional não encontrado.' });
        }

        const ehMestreOuAdmin = membro.role === 'admin' || String(membro.nickname || '').toLowerCase().trim() === 'mestre';
        if (!ehCargoCoronelOuSuperior(membro.cargo) && !ehMestreOuAdmin) {
            return res.status(403).json({
                success: false,
                message: 'Acesso restrito: Apenas Coronel, Coronel-AL ou General podem assumir as vagas de Coronel de Turno.'
            });
        }

        const agora = new Date();

        // Limite de 1 turno por coronel (seja ativo ou aguardando envio do relatório)
        const turnoExistente = await TurnoCoronel.findOne({
            coronelId: membro._id,
            status: { $in: ['ativo', 'aguardando_relatorio'] }
        });
        if (turnoExistente) {
            const motivoStatus = turnoExistente.status === 'aguardando_relatorio'
                ? `Você possui um plantão na Vaga ${turnoExistente.vaga} aguardando o envio do relatório.`
                : `Você já está com um plantão de Coronel ativo na Vaga ${turnoExistente.vaga}.`;
            return res.status(400).json({
                success: false,
                message: `${motivoStatus} Conclua-o com o relatório antes de assumir outro.`
            });
        }

        // Verifica se a vaga específica já está ocupada (ativo ou aguardando relatório)
        const vagaOcupada = await TurnoCoronel.findOne({
            vaga: vagaNum,
            status: { $in: ['ativo', 'aguardando_relatorio'] }
        });
        if (vagaOcupada) {
            return res.status(400).json({
                success: false,
                message: `A Vaga ${vagaNum} está ocupada por ${vagaOcupada.coronelNickname} (${vagaOcupada.status === 'aguardando_relatorio' ? 'aguardando relatório' : 'em andamento'}). Escolha outra vaga.`
            });
        }

        const DURACAO_3H_MS = 3 * 3600 * 1000;
        const fimPrevisto = new Date(agora.getTime() + DURACAO_3H_MS);

        const novoTurnoCoronel = new TurnoCoronel({
            coronelId: membro._id,
            coronelNickname: membro.nickname,
            coronelCargo: membro.cargo || 'Coronel',
            vaga: vagaNum,
            inicioEm: agora,
            fimPrevistoEm: fimPrevisto,
            status: 'ativo'
        });
        await novoTurnoCoronel.save();

        const horaInicioStr = agora.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
        const horaFimStr = fimPrevisto.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });

        const mensagemMural = `🚨 <b>CORONEL DE TURNO ASSUMIDO!</b><br><br>O <b>${membro.cargo} ${membro.nickname}</b> assumiu a <b>Vaga ${vagaNum}</b> do Plantão Oficial de 3 Horas (${horaInicioStr} às ${horaFimStr}).<br><br><b>Responsabilidades do Coronel de Turno:</b> Recrutamento da tropa, verificação de fardamento militar, condução e fiscalização das missões do efetivo e elaboração do relatório final.`;

        // Salva aviso na caixa de entrada de todos os membros
        const notifGeralCoronel = {
            titulo: `👑 Coronel de Turno: ${membro.nickname}`,
            mensagem: mensagemMural,
            data: new Date()
        };
        await User.updateMany(
            {},
            {
                $push: {
                    caixaEntrada: {
                        $each: [notifGeralCoronel],
                        $slice: -30
                    }
                }
            }
        );

        // Dispara notificação push para todos os membros inscritos
        const membrosComPush = await User.find({ pushSubscription: { $exists: true, $ne: null } }, '_id pushSubscription').lean();
        const payloadPushCoronel = JSON.stringify({
            id: 'coronel_assumiu_' + novoTurnoCoronel._id,
            tag: 'coronel_assumiu_' + novoTurnoCoronel._id,
            title: `👑 Coronel de Turno: ${membro.nickname}`,
            body: `${membro.cargo} ${membro.nickname} assumiu a Vaga ${vagaNum} do plantão (3h). Responsável por recrutamento e missões do efetivo!`,
            url: '/dashboard.html'
        });

        for (const m of membrosComPush) {
            if (m.pushSubscription && m.pushSubscription.endpoint) {
                webpush.sendNotification(m.pushSubscription, payloadPushCoronel).catch(() => {});
            }
        }

        // Emite alerta em tempo real via Socket.IO para todos os clientes conectados sem restrição de sala
        io.emit('coronel_assumiu_plantao', {
            id: novoTurnoCoronel._id,
            coronelNickname: membro.nickname,
            coronelCargo: membro.cargo,
            vaga: vagaNum,
            inicioEm: agora,
            fimPrevistoEm: fimPrevisto,
            mensagem: mensagemMural
        });
        io.emit('atualizar_turno_coronel');
        io.emit('atualizar_status_geral_tropa');

        await registarLogAdmin(
            membro.nickname,
            'Assumiu Plantão de Coronel (3h)',
            `Vaga ${vagaNum} assumida por ${membro.nickname} (${membro.cargo}). Horário: ${horaInicioStr} até ${horaFimStr} (Brasília).`
        );

        res.json({
            success: true,
            message: `Você assumiu com sucesso a Vaga ${vagaNum} do Plantão de Coronel por 3 horas!`,
            turno: novoTurnoCoronel
        });
    } catch (e) {
        console.error("Erro ao assumir plantão de Coronel:", e);
        res.status(500).json({ success: false, message: 'Erro ao assumir plantão de coronel: ' + e.message });
    }
});

// 3. Submeter Relatório de Recrutamento e Fardamento do Plantão
app.post('/api/coronel/relatorio', async (req, res) => {
    try {
        const { turnoId, id, vaga, slot, nickname, recrutamentos, missoesSupervisionadas, resumoGeral, fardamentoStatus } = req.body;
        const idFinal = turnoId || id;

        let turno = null;
        if (idFinal && String(idFinal).match(/^[0-9a-fA-F]{24}$/)) {
            turno = await TurnoCoronel.findById(idFinal);
        }

        if (!turno && (vaga || slot)) {
            const numVaga = parseInt(vaga || slot, 10);
            if ([1, 2, 3].includes(numVaga)) {
                turno = await TurnoCoronel.findOne({ vaga: numVaga, status: { $in: ['ativo', 'aguardando_relatorio'] } }).sort({ dataCriacao: -1 });
            }
        }

        if (!turno && nickname) {
            turno = await TurnoCoronel.findOne({
                coronelNickname: new RegExp('^' + escaparRegex(String(nickname).trim()) + '$', 'i'),
                status: { $in: ['ativo', 'aguardando_relatorio'] }
            }).sort({ dataCriacao: -1 });
        }

        if (!turno) {
            return res.status(404).json({ success: false, message: 'Plantão de coronel ativo ou aguardando relatório não encontrado.' });
        }

        const listaRecrutados = Array.isArray(recrutamentos) ? recrutamentos.map(r => ({
            nome: String(r.nome || '').trim(),
            level: String(r.level || 'Não informado').trim(),
            whatsapp: String(r.whatsapp || 'Não possui/não informado').trim(),
            fardaEntregue: r.fardaEntregue !== false,
            observacoes: String(r.observacoes || '').trim()
        })).filter(r => r.nome !== '') : [];

        const agoraConclusao = new Date();
        turno.relatorioEnviado = true;
        turno.relatorio = {
            recrutamentos: listaRecrutados,
            totalRecrutados: listaRecrutados.length,
            missoesSupervisionadas: String(missoesSupervisionadas || '').trim(),
            resumoGeral: String(resumoGeral || '').trim(),
            fardamentoStatus: String(fardamentoStatus || 'Farda padrão entregue e orientada a todos').trim(),
            enviadoEm: agoraConclusao
        };

        // O envio do relatório conclui o plantão de forma definitiva e libera a vaga imediatamente
        turno.status = 'concluido';
        turno.fimRealEm = agoraConclusao;

        await turno.save();

        await registarLogAdmin(
            turno.coronelNickname,
            'Relatório de Coronel Enviado e Vaga Liberada',
            `Turno Vaga ${turno.vaga} finalizado com sucesso por ${turno.coronelNickname}: ${listaRecrutados.length} recrutado(s), fardamento: ${turno.relatorio.fardamentoStatus}. Vaga ${turno.vaga} desocupada.`
        );

        // Notifica e convida operacionais para avaliarem o plantão
        io.emit('coronel_turno_finalizado', {
            turnoId: turno._id,
            coronelNickname: turno.coronelNickname,
            coronelCargo: turno.coronelCargo,
            vaga: turno.vaga,
            fimRealEm: turno.fimRealEm
        });

        // Persiste convite de avaliação na caixa de entrada dos demais operacionais
        const notifAvaliacao = {
            titulo: `⭐ Avalie o Coronel ${turno.coronelNickname}`,
            mensagem: `O plantão de 3 horas do <b>${turno.coronelCargo} ${turno.coronelNickname}</b> (Vaga ${turno.vaga}) foi concluído com envio de relatório. Abra o painel para registrar sua avaliação de 1 a 5 estrelas!`,
            data: new Date()
        };
        await User.updateMany(
            { nickname: { $ne: turno.coronelNickname } },
            { $push: { caixaEntrada: { $each: [notifAvaliacao], $slice: -30 } } }
        );

        // Emite atualização imediata para que tanto o ADM quanto a tropa vejam a vaga livre e o relatório no mural sem F5
        io.emit('atualizar_turno_coronel');
        io.emit('atualizar_status_geral_tropa');

        res.json({
            success: true,
            message: 'Relatório enviado com sucesso, turno concluído e vaga liberada!',
            vagaLiberada: turno.vaga,
            relatorio: turno.relatorio
        });
    } catch (e) {
        console.error("Erro ao salvar relatório de coronel:", e);
        res.status(500).json({ success: false, message: 'Erro ao registrar relatório de coronel.' });
    }
});

// 4. Finalizar plantão de Coronel (com suporte a finalização forçada pelo ADM/General sem erro 400)
app.post('/api/coronel/finalizar', async (req, res) => {
    try {
        const { turnoId, id, vaga, slot, nickname, adminNickname, autor, forcado } = req.body;
        const idFinal = turnoId || id;

        let turno = null;
        if (idFinal && String(idFinal).match(/^[0-9a-fA-F]{24}$/)) {
            turno = await TurnoCoronel.findById(idFinal);
        }

        if (!turno && (vaga || slot)) {
            const numVaga = parseInt(vaga || slot, 10);
            if ([1, 2, 3].includes(numVaga)) {
                turno = await TurnoCoronel.findOne({ vaga: numVaga, status: { $in: ['ativo', 'aguardando_relatorio'] } }).sort({ dataCriacao: -1 });
            }
        }

        if (!turno && nickname) {
            turno = await TurnoCoronel.findOne({
                coronelNickname: new RegExp('^' + escaparRegex(String(nickname).trim()) + '$', 'i'),
                status: { $in: ['ativo', 'aguardando_relatorio'] }
            }).sort({ dataCriacao: -1 });
        }

        if (!turno) {
            return res.status(404).json({ success: false, message: 'Plantão de coronel não encontrado.' });
        }

        const solicitante = adminNickname || autor || nickname || turno.coronelNickname;
        let ehComandoAdmin = false;
        if (solicitante) {
            const nickSol = String(solicitante).toLowerCase().trim();
            if (nickSol === 'mestre') {
                ehComandoAdmin = true;
            } else {
                const usuarioSol = await User.findOne({ nickname: new RegExp('^' + escaparRegex(nickSol) + '$', 'i') }, 'role cargo').lean();
                if (usuarioSol && (usuarioSol.role === 'admin' || ehCargoCoronelOuSuperior(usuarioSol.cargo))) {
                    ehComandoAdmin = true;
                }
            }
        }

        const ehEncerramentoForcado = forcado === true || ehComandoAdmin;

        // Se NÃO for encerramento forçado do comando, exige envio prévio do relatório
        if (!ehEncerramentoForcado && !turno.relatorioEnviado) {
            return res.status(400).json({
                success: false,
                exigeRelatorio: true,
                message: 'É obrigatório preencher e enviar o relatório de recrutamento e fardamento antes de concluir o plantão.'
            });
        }

        const agoraFinalizacao = new Date();
        turno.status = 'concluido';
        turno.fimRealEm = agoraFinalizacao;

        // Se encerrado pelo comando sem relatório, define relatório sumário para fins de histórico e auditoria
        if (!turno.relatorioEnviado) {
            turno.relatorioEnviado = true;
            turno.relatorio = {
                recrutamentos: [],
                totalRecrutados: 0,
                missoesSupervisionadas: 'Encerramento administrativo forçado pelo Comando',
                resumoGeral: `Turno finalizado diretamente pelo Comando (${solicitante}).`,
                fardamentoStatus: 'Encerramento Administrativo',
                enviadoEm: agoraFinalizacao
            };
        }

        await turno.save();

        await registarLogAdmin(
            solicitante,
            ehEncerramentoForcado ? 'Finalizou Turno de Coronel (Forçado)' : 'Finalizou Plantão de Coronel',
            `Plantão da Vaga ${turno.vaga} concluído por ${solicitante} referente ao Coronel ${turno.coronelNickname}. Vaga liberada com sucesso.`
        );

        // Notifica e convida todos os membros a avaliarem o desempenho do Coronel no plantão
        io.emit('coronel_turno_finalizado', {
            turnoId: turno._id,
            coronelNickname: turno.coronelNickname,
            coronelCargo: turno.coronelCargo,
            vaga: turno.vaga,
            fimRealEm: turno.fimRealEm
        });

        // Persiste aviso no mural dos operacionais convidando a avaliar
        const notifAvaliacao = {
            titulo: `⭐ Avalie o Coronel ${turno.coronelNickname}`,
            mensagem: `O plantão de 3 horas do <b>${turno.coronelCargo} ${turno.coronelNickname}</b> (Vaga ${turno.vaga}) foi concluído. Abra o painel para registrar sua avaliação de 1 a 5 estrelas!`,
            data: new Date()
        };
        await User.updateMany(
            { nickname: { $ne: turno.coronelNickname } },
            { $push: { caixaEntrada: { $each: [notifAvaliacao], $slice: -30 } } }
        );

        io.emit('atualizar_turno_coronel');
        io.emit('atualizar_status_geral_tropa');

        res.json({
            success: true,
            message: `Plantão de Coronel da Vaga ${turno.vaga} finalizado com sucesso e vaga liberada!`,
            vagaLiberada: turno.vaga
        });
    } catch (e) {
        console.error("Erro ao finalizar plantão de coronel:", e);
        res.status(500).json({ success: false, message: 'Erro ao finalizar plantão: ' + e.message });
    }
});

// 5. Avaliação individual por vaga de Coronel (1ª, 2ª e 3ª vaga avaliadas separadamente)
app.post('/api/coronel/avaliar', async (req, res) => {
    try {
        const { turnoId, turnoIds, nickname, estrelas, observacao } = req.body;
        if (!nickname) {
            return res.status(400).json({ success: false, message: 'Nickname do avaliador é obrigatório.' });
        }

        if (Array.isArray(turnoIds) && turnoIds.length > 1) {
            return res.status(400).json({
                success: false,
                message: 'Cada vaga de Coronel deve ser avaliada individualmente, uma por vez.'
            });
        }

        const idAlvo = turnoId || (Array.isArray(turnoIds) && turnoIds.length === 1 ? turnoIds[0] : null);
        if (!idAlvo || !String(idAlvo).match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({ success: false, message: 'Identificador da vaga/turno inválido ou ausente.' });
        }

        const notaEstrelas = Math.min(5, Math.max(1, parseInt(estrelas, 10) || 5));
        const obsFinal = observacao ? String(observacao).trim() : '';
        const nickLimpo = String(nickname).trim().toLowerCase();

        const turno = await TurnoCoronel.findById(idAlvo);
        if (!turno) {
            return res.status(404).json({ success: false, message: 'Plantão/vaga de coronel não encontrado.' });
        }

        const membroAvaliador = await User.findOne({ nickname: new RegExp("^" + escaparRegex(String(nickname).trim()) + "$", "i") }).lean();
        if (contaCriadaAposConclusaoTurno(membroAvaliador, turno)) {
            return res.status(403).json({
                success: false,
                message: "Sua conta foi criada após o encerramento deste plantão de Coronel e não pode avaliá-lo."
            });
        }

        if ((turno.coronelNickname || '').toLowerCase().trim() === nickLimpo) {
            return res.status(400).json({ success: false, message: 'Você não pode avaliar o seu próprio plantão.' });
        }

        turno.avaliacoes = Array.isArray(turno.avaliacoes) ? turno.avaliacoes : [];
        const jaAvaliouVaga = turno.avaliacoes.some(a => (a.nickname || '').toLowerCase().trim() === nickLimpo);
        if (jaAvaliouVaga) {
            return res.status(400).json({
                success: false,
                message: `Você já registrou a avaliação individual da Vaga ${turno.vaga} (${turno.coronelNickname}).`
            });
        }

        const novaAvaliacao = {
            nickname: String(nickname).trim(),
            vaga: turno.vaga,
            estrelas: notaEstrelas,
            observacao: obsFinal,
            data: new Date()
        };

        turno.avaliacoes.push(novaAvaliacao);
        turno.totalAvaliacoes = turno.avaliacoes.length;

        const somaEstrelas = turno.avaliacoes.reduce((acc, a) => acc + (Number(a.estrelas) || 0), 0);
        turno.mediaEstrelas = parseFloat((somaEstrelas / turno.totalAvaliacoes).toFixed(1));
        await turno.save();

        await registarLogAdmin(
            nickname,
            'Avaliação Individual de Vaga de Coronel',
            `${nickname} avaliou individualmente a Vaga ${turno.vaga} (${turno.coronelNickname}) com ${notaEstrelas}/5 estrelas (comentário restrito ao Mestre General).`
        );

        io.emit('atualizar_turno_coronel');
        io.emit('atualizar_avaliacoes_coronel', {
            turnoId: turno._id,
            vaga: turno.vaga,
            coronelNickname: turno.coronelNickname,
            nickname,
            estrelas: notaEstrelas
        });
        io.emit('atualizar_status_geral_tropa');

        res.json({
            success: true,
            message: `Avaliação individual da Vaga ${turno.vaga} (${turno.coronelNickname}) com ${notaEstrelas} estrela(s) registrada com sucesso!`
        });
    } catch (e) {
        console.error("Erro ao avaliar vaga individual de coronel:", e);
        res.status(500).json({ success: false, message: 'Erro ao registrar avaliação.' });
    }
});

// 6. Consultar vagas individuais de Coronel pendentes de avaliação para o membro
app.get('/api/coronel/avaliacoes-pendentes/:nickname', async (req, res) => {
    try {
        const { nickname } = req.params;
        if (!nickname) {
            return res.json({ success: true, pendentes: [], pendenteUnificado: null });
        }

        const nickLimpo = String(nickname).trim().toLowerCase();

        // Obtém rigorosamente o ÚLTIMO plantão de Coronel concluído
        const ultimoTurno = await TurnoCoronel.findOne({ status: 'concluido' })
            .sort({ fimRealEm: -1, dataCriacao: -1 })
            .lean();

        if (!ultimoTurno || !ultimoTurno.fimRealEm) {
            return res.json({ success: true, pendentes: [], pendenteUnificado: null });
        }

        // Busca os turnos concluídos na mesma janela de rodada em torno do último encerramento
        const tempoFimMs = new Date(ultimoTurno.fimRealEm).getTime();
        const janelaInicioMs = tempoFimMs - (3 * 3600 * 1000);
        const janelaFimMs = tempoFimMs + (30 * 60 * 1000);

        const turnosRodada = await TurnoCoronel.find({
            status: 'concluido',
            fimRealEm: { $gte: new Date(janelaInicioMs), $lte: new Date(janelaFimMs) }
        }).sort({ vaga: 1, fimRealEm: -1 }).lean();

        const membroAvaliador = await User.findOne({ nickname: new RegExp("^" + escaparRegex(String(nickname).trim()) + "$", "i") }).lean();

        // Filtra apenas vagas individuais que o membro ainda não avaliou e onde não é o Coronel
        const vagasPendentesIndividuais = turnosRodada
            .filter(t => {
                if (contaCriadaAposConclusaoTurno(membroAvaliador, t)) return false;
                const ehProprioCoronel = (t.coronelNickname || '').toLowerCase().trim() === nickLimpo;
                if (ehProprioCoronel) return false;
                const jaAvaliouEstaVaga = Array.isArray(t.avaliacoes) &&
                    t.avaliacoes.some(a => (a.nickname || '').toLowerCase().trim() === nickLimpo);
                return !jaAvaliouEstaVaga;
            })
            .map(t => ({
                turnoId: t._id,
                vaga: t.vaga,
                coronelNickname: t.coronelNickname,
                coronelCargo: t.coronelCargo,
                fimRealEm: t.fimRealEm,
                recrutadosCount: (t.relatorio && Array.isArray(t.relatorio.recrutamentos)) ? t.relatorio.recrutamentos.length : 0
            }));

        if (vagasPendentesIndividuais.length === 0) {
            return res.json({ success: true, pendentes: [], pendenteUnificado: null });
        }

        // Mantém compatibilidade enviando cada vaga individual em pendentes e a próxima vaga na fila em pendenteUnificado
        const proximaVaga = vagasPendentesIndividuais[0];
        const pendenteCompativel = {
            turnoId: proximaVaga.turnoId,
            turnoIds: [proximaVaga.turnoId],
            fimRealEm: proximaVaga.fimRealEm,
            coroneis: [proximaVaga]
        };

        res.json({
            success: true,
            pendentes: vagasPendentesIndividuais,
            pendenteUnificado: pendenteCompativel
        });
    } catch (e) {
        console.error("Erro ao verificar avaliações pendentes individuais:", e);
        res.status(500).json({ success: false, message: 'Erro ao buscar avaliações pendentes.' });
    }
});

// 7. Histórico de relatórios de plantão de Coronel (comentários/avaliações restritos ao Mestre General)
app.get('/api/coronel/relatorios-historico', async (req, res) => {
    try {
        const solicitanteNick = String(
            req.query.solicitante || req.query.adminNickname || req.query.nickname || req.headers['x-user-nickname'] || ''
        ).trim().toLowerCase();
        const ehMestreGeneral = solicitanteNick === 'mestre';

        const relatoriosBrutos = await TurnoCoronel.find({ relatorioEnviado: true })
            .sort({ 'relatorio.enviadoEm': -1, dataCriacao: -1 })
            .limit(60)
            .lean();

        // Garante que comentários e detalhes de avaliações só sejam retornados para o Mestre General
        const relatorios = relatoriosBrutos.map(item => {
            if (ehMestreGeneral) {
                return item;
            }
            const { avaliacoes, ...restante } = item;
            return {
                ...restante,
                avaliacoes: [],
                avaliacoesRestritasMestre: true
            };
        });

        res.json({ success: true, relatorios, ehMestreGeneral });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao listar histórico de relatórios.' });
    }
});

// 8. Rota exclusiva para o Mestre (General) apagar relatório de plantão de Coronel
app.delete('/api/coronel/relatorio/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const adminNickname = String(req.query.adminNickname || req.body.adminNickname || '').toLowerCase().trim();

        if (adminNickname !== 'mestre') {
            return res.status(403).json({
                success: false,
                message: 'Acesso negado: Apenas a conta Mestre (General) tem autorização para excluir relatórios.'
            });
        }

        const turno = await TurnoCoronel.findById(id);
        if (!turno) {
            return res.status(404).json({ success: false, message: 'Relatório/plantão não encontrado.' });
        }

        const coronelNick = turno.coronelNickname;
        const vagaNum = turno.vaga;

        await TurnoCoronel.findByIdAndDelete(id);

        await registarLogAdmin(
            'Mestre',
            'Exclusão de Relatório de Coronel',
            `O relatório do plantão da Vaga ${vagaNum} (${coronelNick}) foi excluído definitivamente pelo Mestre.`
        );

        io.emit('atualizar_turno_coronel');
        io.emit('atualizar_status_geral_tropa');

        res.json({ success: true, message: 'Relatório de plantão excluído com sucesso pelo Mestre!' });
    } catch (e) {
        console.error("Erro ao excluir relatório de coronel:", e);
        res.status(500).json({ success: false, message: 'Erro interno ao excluir relatório.' });
    }
});

// --- ROTAS DE NOTIFICAÇÃO DE ATUALIZAÇÕES DO SISTEMA (SEM DUPLICATAS) ---
const ultimasAtualizacoesDisparadas = new Set();

app.post('/api/admin/sistema/notificar-atualizacao', async (req, res) => {
    try {
        const { adminNickname, titulo, detalhes } = req.body;
        const tituloFinal = titulo ? String(titulo).trim() : 'Atualização no Sistema Salazar';
        const detalhesFinal = detalhes ? String(detalhes).trim() : 'Novas melhorias e ajustes operacionais foram implementados no painel.';
        const autor = adminNickname || 'Comando Superior';

        const hashChave = `${tituloFinal.toLowerCase()}_${detalhesFinal.slice(0, 50).toLowerCase()}`;
        if (ultimasAtualizacoesDisparadas.has(hashChave)) {
            return res.json({ success: true, message: 'Esta atualização já foi transmitida recentemente aos operacionais.' });
        }
        ultimasAtualizacoesDisparadas.add(hashChave);
        setTimeout(() => ultimasAtualizacoesDisparadas.delete(hashChave), 60000);

        const agora = new Date();
        const dataFormatada = agora.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        const tagAlerta = 'update_sistema_' + agora.getTime();

        const notifGeral = {
            titulo: `🚀 ${tituloFinal}`,
            mensagem: `<b>[Atualização do Sistema - ${dataFormatada}]</b><br>${detalhesFinal}<br><br><small>Publicado por: ${autor}</small>`,
            data: agora
        };

        await User.updateMany(
            {},
            {
                $push: {
                    caixaEntrada: {
                        $each: [notifGeral],
                        $slice: -30
                    }
                }
            }
        );

        // Dispara push para membros com subscription ativa
        const membrosComPush = await User.find({ pushSubscription: { $exists: true, $ne: null } }, '_id pushSubscription').lean();
        const payloadPush = JSON.stringify({
            id: tagAlerta,
            tag: tagAlerta,
            title: `🚀 ${tituloFinal}`,
            body: detalhesFinal.replace(/<[^>]*>?/gm, ''),
            url: '/dashboard.html'
        });

        for (const m of membrosComPush) {
            if (m.pushSubscription && m.pushSubscription.endpoint) {
                webpush.sendNotification(m.pushSubscription, payloadPush).catch(() => {});
            }
        }

        io.emit('sistema:atualizacao_publicada', {
            id: tagAlerta,
            titulo: tituloFinal,
            detalhes: detalhesFinal,
            autor,
            dataFormatada
        });
        io.emit('atualizar_status_geral_tropa');

        await registarLogAdmin(autor, 'Publicou Atualização do Sistema', `${tituloFinal}: ${detalhesFinal.slice(0, 100)}...`);

        res.json({ success: true, message: 'Atualização do sistema transmitida com sucesso para toda a tropa!' });
    } catch (e) {
        console.error("Erro ao publicar atualização do sistema:", e);
        res.status(500).json({ success: false, message: 'Erro ao emitir atualização.' });
    }
});

// --- ROTAS DO LINK DO WHATSAPP ---
app.get('/api/admin/whatsapp-link', async (req, res) => {
    try {
        const config = await ConfigSorteio.collection.findOne({ chave: 'whatsapp_grupo' });
        res.json({ success: true, link: config ? config.link : '' });
    } catch (e) {
        console.error("Erro ao buscar link WhatsApp:", e);
        res.status(500).json({ success: false, message: 'Erro ao buscar link do WhatsApp' });
    }
});

app.post('/api/admin/whatsapp-link', async (req, res) => {
    try {
        const { adminNickname, link } = req.body;

        await ConfigSorteio.collection.updateOne(
            { chave: 'whatsapp_grupo' },
            {
                $set: {
                    chave: 'whatsapp_grupo',
                    link: link || '',
                    atualizadoPor: adminNickname || 'Comando',
                    data: new Date()
                }
            },
            { upsert: true }
        );

        io.emit('atualizar_whatsapp_link', { link: link || '' });
        io.emit('atualizar_status_geral_tropa');

        await registarLogAdmin(adminNickname || 'Comando', 'Atualizou Link do WhatsApp', `Novo link configurado: ${link}`);
        res.json({ success: true, message: 'Link do WhatsApp atualizado com sucesso!' });
    } catch (e) {
        console.error("Erro ao salvar link WhatsApp:", e);
        res.status(500).json({ success: false, message: 'Erro ao salvar link do WhatsApp' });
    }
});

// --- CONTROLE DE TURNOS: VERIFICAÇÃO A CADA 1 HORA, AVISO DE 10 MIN E ENCERRAMENTO ÀS 02:05 ---
const avisosPrevios1hDisparados = new Map();
const verificacoesSolicitadas1h = new Map();

function obterCicloHoraAtual(segundosTotais) {
    const LIMITE_1H = 3600;
    return Math.max(1, Math.floor(Number(segundosTotais || 0) / LIMITE_1H) + 1);
}

function jaConfirmouCicloHora(membro, cicloHora) {
    if (!membro || !Array.isArray(membro.comprovantesTurnoAtivo)) return false;
    return membro.comprovantesTurnoAtivo.some(c => {
        const tipo = String(c && c.tipo ? c.tipo : '');
        return tipo.includes(`Ciclo ${cicloHora}h`) || tipo.includes('Verificação 1 Hora');
    });
}

async function verificarFechamentoAutomaticoTurnos() {
    try {
        if (mongoose.connection.readyState !== 1) return;
        const comp = obterComponentesBrasilia(new Date());
        const agoraMs = Date.now();
        const LIMITE_1H_SEGUNDOS = 3600; // 1 hora
        const AVISO_10MIN_ANTECEDENCIA_SEGUNDOS = 50 * 60; // 50 minutos (10 minutos antes de cada 1h)

        // 1. MONITORAMENTO A CADA 1 HORA: AVISO PRÉVIO DE 10 MIN, VERIFICAÇÃO IMEDIATA E PAUSA SE NÃO CONFIRMADO
        const operacionaisEmPlantao = await User.find(
            { $or: [{ emPlantao: true }, { estadoTurno: { $in: ['ativo', 'pausado'] } }] },
            'nickname cargo estadoTurno segundosAcumulados inicioPlantao comprovantesTurnoAtivo'
        );

        for (const membro of operacionaisEmPlantao) {
            let segundosTotais = Number(membro.segundosAcumulados || 0);
            if (membro.estadoTurno === 'ativo' && membro.inicioPlantao) {
                const decorrido = calcularSegundosValidosNoHorario(membro.inicioPlantao, agoraMs);
                if (decorrido > 0) segundosTotais += decorrido;
            }

            const cicloAtual = obterCicloHoraAtual(segundosTotais);
            const limiteCicloSeg = cicloAtual * LIMITE_1H_SEGUNDOS;
            const inicioAvisoCicloSeg = ((cicloAtual - 1) * LIMITE_1H_SEGUNDOS) + AVISO_10MIN_ANTECEDENCIA_SEGUNDOS;
            const jaConfirmouEsteCiclo = jaConfirmouCicloHora(membro, cicloAtual);

            const membroChave = String(membro._id);
            const tsInicioRef = membro.inicioPlantao ? new Date(membro.inicioPlantao).getTime() : agoraMs;
            const chaveAviso = `${membroChave}_${tsInicioRef}_aviso_${cicloAtual}h`;
            const chaveVerif = `${membroChave}_${tsInicioRef}_verif_${cicloAtual}h`;

            if (!jaConfirmouEsteCiclo && segundosTotais >= limiteCicloSeg) {
                if (membro.estadoTurno === 'ativo') {
                    await User.updateOne(
                        { _id: membro._id },
                        { $set: { estadoTurno: 'pausado', segundosAcumulados: limiteCicloSeg, inicioPlantao: null } }
                    );
                }
                if (!verificacoesSolicitadas1h.has(chaveVerif)) {
                    verificacoesSolicitadas1h.set(chaveVerif, agoraMs);
                    await enviarNotificacaoMembro(membro._id, {
                        titulo: `🔎 Verificação de Turno (${cicloAtual}h)`,
                        mensagem: `O teu turno atingiu ${cicloAtual}h e foi pausado até a confirmação de presença. Confirma agora para prosseguir.`,
                        tag: `verif_1h_${membro._id}_${cicloAtual}h`,
                        url: '/dashboard.html'
                    });
                    io.emit('alerta_limite_3h_turno', {
                        nickname: membro.nickname.toLowerCase(),
                        cicloHora: cicloAtual,
                        segundosTotais: limiteCicloSeg,
                        minutosRestantes: 0,
                        congelado: true,
                        pausadoPorVerificacao: true
                    });
                    io.emit('atualizar_estado_turno_usuario', {
                        nickname: membro.nickname.toLowerCase(),
                        estadoTurno: 'pausado',
                        verificacaoPendente: true,
                        cicloHora: cicloAtual
                    });
                    io.emit('atualizar_status_geral_tropa');
                }
            } else if (!jaConfirmouEsteCiclo && segundosTotais >= inicioAvisoCicloSeg) {
                if (!avisosPrevios1hDisparados.has(chaveAviso)) {
                    avisosPrevios1hDisparados.set(chaveAviso, agoraMs);
                    const minutosRestantes = Math.max(1, Math.ceil((limiteCicloSeg - segundosTotais) / 60));
                    const msgAviso = `Faltam cerca de ${minutosRestantes} minuto(s) para completar ${cicloAtual}h de turno. A verificação de presença será solicitada e o turno será pausado se não for confirmado.`;

                    await enviarNotificacaoMembro(membro._id, {
                        titulo: `⏳ Aviso: Verificação de Turno em ${minutosRestantes} min`,
                        mensagem: msgAviso,
                        tag: `aviso_10m_1h_${membro._id}_${cicloAtual}h`,
                        url: '/dashboard.html'
                    });

                    io.emit('alerta_limite_3h_turno', {
                        nickname: membro.nickname.toLowerCase(),
                        cicloHora: cicloAtual,
                        segundosTotais,
                        minutosRestantes,
                        congelado: false,
                        avisoAntecedencia10m: true
                    });
                    io.emit('atualizar_status_geral_tropa');
                }
            }
        }

        // 2. Dispara o fechamento diário regulamentar na faixa das 02:05 no Horário de Brasília
        if (comp.hora === 2 && comp.minuto >= 5 && comp.minuto <= 7) {
            const membrosEmPlantao = await User.find(
                { $or: [{ emPlantao: true }, { estadoTurno: { $in: ['ativo', 'pausado'] } }] },
                'nickname cargo estadoTurno segundosAcumulados inicioPlantao fotoComprovanteAtiva comprovantesTurnoAtivo'
            );

            for (const membro of membrosEmPlantao) {
                let segundosTotais = Number(membro.segundosAcumulados || 0);
                if (membro.estadoTurno === 'ativo' && membro.inicioPlantao) {
                    const decorridoValido = calcularSegundosValidosNoHorario(membro.inicioPlantao, Date.now());
                    if (decorridoValido > 0) segundosTotais += decorridoValido;
                }

                const refInicio = membro.inicioPlantao ? new Date(membro.inicioPlantao).getTime() : (Date.now() - (60 * 60 * 1000));
                const limite02hMs = obterTimestampLimite02hBrasilia(refInicio);
                const dataCiclo = obterDataCicloBrasil(limite02hMs - 1000);

                if (segundosTotais >= 5) {
                    const duracaoFormatada = converterSegundosParaDuracao(segundosTotais);
                    const comprovanteFinal = membro.fotoComprovanteAtiva || 'Fechamento Automático (Limite 02:00)';
                    const comprovantesLista = Array.isArray(membro.comprovantesTurnoAtivo) ? membro.comprovantesTurnoAtivo : [];
                    const resumoRank = await obterPosicaoEResumoRanking(membro.nickname);

                    const novoTurno = {
                        data: new Date(limite02hMs),
                        inicioEm: membro.inicioPlantao || new Date(limite02hMs - (segundosTotais * 1000)),
                        fimEm: new Date(limite02hMs),
                        duracao: duracaoFormatada,
                        segundosTotais: segundosTotais,
                        posicaoRanking: resumoRank.posicao,
                        totalAcumuladoFormatado: resumoRank.totalFormatado,
                        motivoEncerramento: 'Fechamento Automático às 02:05 (Limite 02:00 Brasília)',
                        fotoComprovante: comprovanteFinal,
                        comprovantesVerificacao: comprovantesLista
                    };

                    await User.updateOne(
                        { _id: membro._id },
                        {
                            $push: {
                                historicoTurnos: { $each: [novoTurno], $slice: -60 },
                                caixaEntrada: {
                                    $each: [{
                                        titulo: '⏱️ Turno Finalizado Automaticamente',
                                        mensagem: `O teu plantão foi encerrado e consolidado automaticamente pelo sistema às 02:05 (limite regulamentar 02:00 horário de Brasília). Duração computada: <b>${duracaoFormatada}</b>.`,
                                        data: new Date()
                                    }],
                                    $slice: -30
                                }
                            },
                            $set: {
                                emPlantao: false,
                                estadoTurno: 'parado',
                                inicioPlantao: null,
                                segundosAcumulados: 0,
                                fotoComprovanteAtiva: '',
                                comprovantesTurnoAtivo: []
                            }
                        }
                    );

                    const pontoExistente = await BatePonto.findOne({ usuario: membro._id, data: dataCiclo, etapa: 3 });
                    let segundosFinaisPonto = segundosTotais;
                    if (pontoExistente && pontoExistente.segundosTotais && !pontoExistente.emAndamento) {
                        segundosFinaisPonto += pontoExistente.segundosTotais;
                    }
                    const duracaoPonto = converterSegundosParaDuracao(segundosFinaisPonto);

                    await BatePonto.findOneAndUpdate(
                        { usuario: membro._id, data: dataCiclo, etapa: 3 },
                        {
                            $set: {
                                nickname: membro.nickname,
                                status: 'presente',
                                duracao: duracaoPonto,
                                segundosTotais: segundosFinaisPonto,
                                fotoComprovante: comprovanteFinal,
                                emAndamento: false,
                                dataRegistro: new Date()
                            }
                        },
                        { upsert: true, returnDocument: 'after' }
                    );

                    io.emit('atualizar_estado_turno_usuario', {
                        nickname: membro.nickname.toLowerCase(),
                        estadoTurno: 'parado',
                        motivo: 'fechamento_0205',
                        duracaoFormatada
                    });
                    await registarLogAdmin(membro.nickname, 'Fechamento Automático', `Turno encerrado e consolidado às 02:05 (limite 02:00). Duração válida: ${duracaoFormatada}`);
                } else {
                    await User.updateOne(
                        { _id: membro._id },
                        {
                            $set: {
                                emPlantao: false,
                                estadoTurno: 'parado',
                                inicioPlantao: null,
                                segundosAcumulados: 0,
                                fotoComprovanteAtiva: ''
                            }
                        }
                    );
                    io.emit('atualizar_estado_turno_usuario', {
                        nickname: membro.nickname.toLowerCase(),
                        estadoTurno: 'parado',
                        motivo: 'descartado_curto'
                    });
                }
            }
            if (membrosEmPlantao.length > 0) {
                io.emit('atualizar_status_geral_tropa');
            }
        }
    } catch (e) {
        console.error("Erro no processo automático de fecho de turnos:", e);
    }
}
setInterval(verificarFechamentoAutomaticoTurnos, 60000);

// --- SISTEMA AUTOMÁTICO DE ALERTA DE INATIVIDADE (+3 DIAS SEM TURNO) ---
async function verificarInatividadeTropa() {
    try {
        if (mongoose.connection.readyState !== 1) return;
        const agora = new Date();
        const tresDiasAtras = new Date(agora.getTime() - (3 * 24 * 60 * 60 * 1000));

        // Projeta apenas o último turno e limite de notificações para economizar RAM
        const membros = await User.find(
            { status: 'ativo' },
            { nickname: 1, 'historicoTurnos.data': 1, 'caixaEntrada.titulo': 1, 'caixaEntrada.data': 1 }
        ).lean();

        for (const membro of membros) {
            const turnosRaw = Array.isArray(membro.historicoTurnos) ? membro.historicoTurnos : [];
            const turnos = turnosRaw.slice(-1);
            let ultimoTurnoData = membro._id.getTimestamp();

            if (turnos.length > 0) {
                const ultimo = turnos[turnos.length - 1];
                if (ultimo && ultimo.data) ultimoTurnoData = new Date(ultimo.data);
            }

            if (ultimoTurnoData < tresDiasAtras) {
                const caixa = Array.isArray(membro.caixaEntrada) ? membro.caixaEntrada.slice(-5) : [];
                const jaNotificadoRecente = caixa.some(n =>
                    n.titulo && n.titulo.includes('Inatividade') && (agora - new Date(n.data)) < 24 * 60 * 60 * 1000
                );

                if (!jaNotificadoRecente) {
                    await User.updateOne(
                        { _id: membro._id },
                        {
                            $push: {
                                caixaEntrada: {
                                    $each: [{
                                        titulo: '⚠️ Aviso de Inatividade',
                                        mensagem: 'Atenção: Detetámos que está há mais de 3 dias sem registar turnos na organização!',
                                        data: new Date()
                                    }],
                                    $slice: -25
                                }
                            }
                        }
                    );
                    await registarLogAdmin('Sistema', 'Alerta de Inatividade', `Operacional ${membro.nickname} está há mais de 3 dias sem turnos.`);
                }
            }
        }
    } catch (e) {
        console.error("Erro ao verificar inatividade:", e);
    }
}
setInterval(verificarInatividadeTropa, 4 * 60 * 60 * 1000);

// --- ROTA DEDICADA PARA MEMBROS INATIVOS (+3 DIAS) ---
app.get('/api/admin/membros-inativos', async (req, res) => {
    try {
        const agora = new Date();
        const tresDiasAtras = new Date(agora.getTime() - (3 * 24 * 60 * 60 * 1000));

        // Projeta somente os campos essenciais com apenas o último registro de turno
        const membros = await User.find(
            { status: 'ativo' },
            { nickname: 1, cargo: 1, 'historicoTurnos.data': 1 }
        ).lean();

        const inativos = [];

        for (const m of membros) {
            const turnosRaw = Array.isArray(m.historicoTurnos) ? m.historicoTurnos : [];
            const turnos = turnosRaw.slice(-1);
            let ultimoTurnoData = m._id.getTimestamp();

            if (turnos.length > 0) {
                const ultimo = turnos[turnos.length - 1];
                if (ultimo && ultimo.data) ultimoTurnoData = new Date(ultimo.data);
            }

            if (ultimoTurnoData < tresDiasAtras) {
                const diasAusente = Math.floor(Math.abs(agora - ultimoTurnoData) / (1000 * 60 * 60 * 24));
                inativos.push({
                    _id: m._id,
                    nickname: m.nickname,
                    cargo: m.cargo || 'Privado',
                    diasAusente: diasAusente,
                    ultimoTurno: new Date(ultimoTurnoData).toLocaleDateString()
                });
            }
        }

        res.json({ success: true, inativos });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao carregar membros inativos.' });
    }
});

// --- ROTAS DE AUTENTICAÇÃO ---
const ultimosLoginsRegistrados = new Map();
setInterval(() => {
    const agora = Date.now();
    for (const [nick, timestamp] of ultimosLoginsRegistrados.entries()) {
        if (agora - timestamp > 60000) ultimosLoginsRegistrados.delete(nick);
    }
}, 300000);

app.post('/api/auth/login', async (req, res) => {
    try {
        const { nickname, senha, password } = req.body;
        const passFinal = senha || password;
        if (!nickname || !passFinal) return res.status(400).json({ success: false, message: 'Preencha os campos.' });

        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({ success: false, message: 'Conexão com a base de dados indisponível no momento. Tente novamente em instantes.' });
        }

        const user = await User.findOne({ nickname: new RegExp('^' + nickname.trim() + '$', 'i') }, 'nickname password cargo role status tutorialConcluido').lean();
        if (!user) return res.status(400).json({ success: false, message: 'Utilizador não encontrado.' });
        if (user.password && user.password !== passFinal) {
            return res.status(400).json({ success: false, message: 'Senha incorreta.' });
        }
        if (user.status === 'pendente') {
            return res.status(403).json({ success: false, message: 'A sua conta aguarda aprovação do Comando para ter acesso ao site.' });
        }

        // Evita gravar entradas duplicadas de login para o mesmo usuário em intervalo menor que 10 segundos
        const nickChave = user.nickname.toLowerCase().trim();
        const agoraMs = Date.now();
        const ultimoLogin = ultimosLoginsRegistrados.get(nickChave);

        if (!ultimoLogin || (agoraMs - ultimoLogin) > 10000) {
            ultimosLoginsRegistrados.set(nickChave, agoraMs);
            await registarLogAdmin(user.nickname, 'Login no Sistema', `Utilizador ${user.nickname} efetuou login.`);
        }
        res.json({
            success: true,
            message: 'Login bem-sucedido',
            user: {
                _id: user._id,
                nickname: user.nickname,
                cargo: user.cargo,
                role: user.role,
                status: user.status,
                telefone: user.telefone || '',
                tutorialConcluido: !!user.tutorialConcluido
            }
        });
    } catch (e) {
        console.error("Erro no login:", e);
        const ehErroBanco = e.name === 'MongoServerSelectionError' || e.name === 'MongoNetworkError' || e.name === 'MongooseError';
        res.status(ehErroBanco ? 503 : 500).json({
            success: false,
            message: ehErroBanco ? 'Falha na conexão com a base de dados MongoDB. Tente novamente mais tarde.' : 'Erro no servidor.'
        });
    }
});

app.post('/api/auth/register', async (req, res) => {
    try {
        const { nickname, senha, password } = req.body;
        const passFinal = senha || password;
        if (!nickname || !passFinal) return res.status(400).json({ success: false, message: 'Preencha o nickname e a senha.' });

        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({ success: false, message: 'Conexão com a base de dados indisponível no momento. Tente novamente em instantes.' });
        }

        const userExiste = await User.findOne({ nickname: new RegExp('^' + nickname.trim() + '$', 'i') }, '_id').lean();
        if (userExiste) return res.status(400).json({ success: false, message: 'Este nickname já está registado.' });

        const novoUtilizador = new User({
            nickname: nickname.trim(),
            password: passFinal,
            cargo: 'Privado',
            status: 'pendente'
        });

        await novoUtilizador.save();
        await registarLogAdmin(nickname.trim(), 'Registo de Conta', `Novo registo de conta pendente para ${nickname.trim()}.`);

        const payloadNovoRegistro = {
            _id: novoUtilizador._id,
            userId: novoUtilizador._id,
            nickname: novoUtilizador.nickname,
            cargo: novoUtilizador.cargo || 'Privado',
            status: novoUtilizador.status || 'pendente',
            emPlantao: false,
            ultimoPlantao: 'Aguardando aprovação'
        };

        // Notifica o General Mestre e Comando Superior (mural + push)
        const mestresEAdmins = await User.find({
            $or: [
                { role: 'admin' },
                { nickname: new RegExp('^mestre$', 'i') },
                { cargo: { $in: ['General', 'Coronel All'] } }
            ]
        }, '_id nickname pushSubscription').lean();

        const notifRegistro = {
            titulo: '📋 Nova Solicitação de Registro',
            mensagem: `O operacional <b>${novoUtilizador.nickname}</b> solicitou cadastro no sistema e aguarda sua aprovação no Painel Administrativo.`,
            data: new Date()
        };

        for (const adm of mestresEAdmins) {
            await User.updateOne(
                { _id: adm._id },
                { $push: { caixaEntrada: { $each: [notifRegistro], $slice: -30 } } }
            );

            if (adm.pushSubscription && adm.pushSubscription.endpoint) {
                const payloadPushAdm = JSON.stringify({
                    id: 'reg_solicitado_' + novoUtilizador._id,
                    tag: 'reg_solicitado_' + novoUtilizador._id,
                    title: '📋 Nova Solicitação de Registro',
                    body: `O operacional ${novoUtilizador.nickname} solicitou cadastro e aguarda sua aprovação.`,
                    url: '/admin.html'
                });
                webpush.sendNotification(adm.pushSubscription, payloadPushAdm).catch(() => {});
            }
        }

        io.emit('registro:solicitado', payloadNovoRegistro);
        io.emit('efetivo:atualizado', payloadNovoRegistro);
        io.emit('atualizar_status_geral_tropa');

        res.json({ success: true, message: 'Conta registada com sucesso! Aguarde aprovação.' });
    } catch (error) {
        console.error("Erro no registro:", error);
        const ehErroBanco = error.name === 'MongoServerSelectionError' || error.name === 'MongoNetworkError' || error.name === 'MongooseError';
        res.status(ehErroBanco ? 503 : 500).json({
            success: false,
            message: ehErroBanco ? 'Falha na conexão com a base de dados MongoDB ao registar conta.' : 'Erro ao registar conta na base de dados.'
        });
    }
});

app.get('/api/membro/perfil/:nickname', async (req, res) => {
    try {
        const parametro = decodeURIComponent(req.params.nickname || '').trim();
        if (!parametro) return res.status(400).json({ success: false, message: 'Identificador do membro não informado.' });

        const conditions = [
            { nickname: new RegExp('^' + escaparRegex(parametro) + '$', 'i') },
            { username: new RegExp('^' + escaparRegex(parametro) + '$', 'i') }
        ];
        if (parametro.match(/^[0-9a-fA-F]{24}$/)) {
            conditions.unshift({ _id: parametro });
        }

        let membro = await User.findOne(
            { $or: conditions },
            'nickname cargo status avatar telefone tutorialConcluido titulosRanking historicoTurnos.duracao historicoTurnos.data'
        ).lean();

        // Caso o usuário esteja autenticado mas não possua documento salvo, sincroniza automaticamente
        if (!membro) {
            const novoNick = parametro.match(/^[0-9a-fA-F]{24}$/) ? 'Operacional' : parametro;
            const novoDoc = new User({
                nickname: novoNick,
                cargo: 'Privado',
                status: 'ativo'
            });
            await novoDoc.save();
            membro = novoDoc.toObject();
        }

        let totalSegundos = 0;
        if (membro.historicoTurnos) {
            membro.historicoTurnos.forEach(t => {
                totalSegundos += converterDuracaoParaSegundos(t.duracao);
            });
        }
        const totalHorasFormatado = converterSegundosParaDuracao(totalSegundos);

        const dataCriacao = membro._id.getTimestamp();
        const diffDias = Math.floor(Math.abs(new Date() - dataCriacao) / (1000 * 60 * 60 * 24));
        const tempoGestaoStr = diffDias === 0 ? 'Menos de 1 dia' : `${diffDias} dia(s) na organização`;

        const ultimoTurno = membro.historicoTurnos && membro.historicoTurnos.length > 0
            ? `${membro.historicoTurnos[membro.historicoTurnos.length - 1].duracao} (${new Date(membro.historicoTurnos[membro.historicoTurnos.length - 1].data).toLocaleDateString()})`
            : 'Nenhum';

        const titulos = membro.titulosRanking || { top1: 0, top2: 0, top3: 0, conquistas: [] };

        res.json({
            success: true,
            perfil: {
                nickname: membro.nickname,
                cargo: membro.cargo || 'Privado',
                status: membro.status || 'ativo',
                avatar: membro.avatar || '',
                telefone: membro.telefone || '',
                totalHoras: totalHorasFormatado,
                tempoGestao: tempoGestaoStr,
                ultimoPlantao: ultimoTurno,
                titulosRanking: titulos,
                tutorialConcluido: !!membro.tutorialConcluido
            }
        });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao carregar perfil.' });
    }
});

app.put('/api/membro/atualizar-avatar', async (req, res) => {
    try {
        const { nickname, avatar } = req.body;
        if (!nickname) return res.status(400).json({ success: false, message: 'Nickname obrigatório.' });

        await User.updateOne(
            { nickname: new RegExp('^' + nickname.trim() + '$', 'i') },
            { $set: { avatar: avatar || '' } }
        );

        res.json({ success: true, message: 'Avatar atualizado com sucesso!' });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao atualizar avatar.' });
    }
});

app.put('/api/membro/tutorial-concluido', async (req, res) => {
    try {
        const { nickname, userId } = req.body;
        const query = [];
        if (userId && String(userId).match(/^[0-9a-fA-F]{24}$/)) query.push({ _id: userId });
        if (nickname) query.push({ nickname: new RegExp('^' + escaparRegex(String(nickname).trim()) + '$', 'i') });

        if (query.length === 0) {
            return res.status(400).json({ success: false, message: 'Identificador do membro não informado.' });
        }

        await User.updateMany({ $or: query }, { $set: { tutorialConcluido: true } });
        res.json({ success: true, message: 'Tutorial marcado como concluído com sucesso definitivo.' });
    } catch (e) {
        console.error("Erro ao registrar conclusão do tutorial:", e);
        res.status(500).json({ success: false, message: 'Erro ao registrar status do tutorial.' });
    }
});

app.put('/api/membro/atualizar-perfil', async (req, res) => {
    try {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({ success: false, message: 'Conexão com a base de dados indisponível no momento. Tente novamente em instantes.' });
        }

        const { id, userId, nickname, novoNickname, username, email, telefone, avatar } = req.body;
        const nickAtual = String(nickname || '').trim();
        const idValido = id || userId;

        const orConditions = [];
        if (idValido && String(idValido).match(/^[0-9a-fA-F]{24}$/)) {
            orConditions.push({ _id: idValido });
        }
        if (nickAtual) {
            orConditions.push({ nickname: new RegExp('^' + escaparRegex(nickAtual) + '$', 'i') });
        }
        if (username) {
            orConditions.push({ username: new RegExp('^' + escaparRegex(username) + '$', 'i') });
        }
        if (email) {
            orConditions.push({ email: new RegExp('^' + escaparRegex(email) + '$', 'i') });
        }

        if (orConditions.length === 0) {
            return res.status(400).json({ success: false, message: 'Identificação do membro não fornecida.' });
        }

        let membro = await User.findOne({ $or: orConditions });

        // Se ainda não existir no banco, cria e sincroniza o documento no ato com senha padrão
        if (!membro) {
            const nickInicial = (novoNickname && novoNickname.trim()) ? novoNickname.trim() : (nickAtual || 'Operacional');
            membro = new User({
                nickname: nickInicial,
                password: 'temp_' + Date.now(),
                cargo: 'Privado',
                status: 'ativo'
            });
            await membro.save();
        }

        const updateData = {};
        let mudouNickname = false;
        let nicknameFinal = membro.nickname;

        const nickCandidato = (novoNickname !== undefined && novoNickname.trim() !== '') ? novoNickname.trim() : '';

        if (nickCandidato && nickCandidato.toLowerCase() !== membro.nickname.toLowerCase()) {
            const regexNickname = /^[a-zA-Z0-9_.\-\s]{2,30}$/;
            if (!regexNickname.test(nickCandidato)) {
                return res.status(400).json({
                    success: false,
                    message: 'O novo nome deve conter entre 2 e 30 caracteres válidos (letras, números, espaços, hífens, pontos ou underlines).'
                });
            }

            const jaExiste = await User.findOne({
                _id: { $ne: membro._id },
                nickname: new RegExp('^' + escaparRegex(nickCandidato) + '$', 'i')
            }).lean();

            if (jaExiste) {
                return res.status(400).json({
                    success: false,
                    message: 'Este novo nome/nickname já está em uso por outro membro da tropa.'
                });
            }

            updateData.nickname = nickCandidato;
            nicknameFinal = nickCandidato;
            mudouNickname = true;
        }

        if (telefone !== undefined) {
            const telLimpo = String(telefone || '').trim();
            updateData.telefone = telLimpo;
            if (telLimpo !== '') {
                registarLogAdmin(nicknameFinal, 'Atualizou Telemóvel / WhatsApp', `Operacional ${nicknameFinal} definiu o número: ${telLimpo}`).catch(() => {});
            }
        }

        if (avatar !== undefined) updateData.avatar = avatar;

        if (Object.keys(updateData).length > 0) {
            await User.updateOne({ _id: membro._id }, { $set: updateData });
        }

        if (mudouNickname) {
            // Sincroniza o nickname desnormalizado nos registros de BatePonto do membro
            try {
                await BatePonto.updateMany(
                    { usuario: membro._id },
                    { $set: { nickname: nicknameFinal } }
                );
            } catch (errBatePonto) {
                console.warn("Aviso ao atualizar nickname no BatePonto:", errBatePonto.message);
            }

            registarLogAdmin(membro.nickname, 'Alteração de Nickname', `Operacional alterou o nome de "${membro.nickname}" para "${nicknameFinal}".`).catch(() => {});
            io.emit('atualizar_status_geral_tropa');
        }

        res.json({
            success: true,
            message: mudouNickname ? `Perfil e nome alterados para "${nicknameFinal}" com sucesso!` : 'Perfil atualizado com sucesso!',
            novoNickname: nicknameFinal,
            telefone: updateData.telefone !== undefined ? updateData.telefone : membro.telefone
        });
    } catch (e) {
        console.error("Erro ao atualizar perfil:", e);
        if (e.code === 11000) {
            const campoDuplicado = Object.keys(e.keyPattern || {})[0] || 'campo';
            return res.status(400).json({
                success: false,
                message: `Conflito de registo: Já existe uma conta com este ${campoDuplicado === 'nickname' ? 'nome/nickname' : campoDuplicado}.`
            });
        }
        if (e.name === 'ValidationError') {
            return res.status(400).json({
                success: false,
                message: 'Dados inválidos: ' + e.message
            });
        }
        const ehErroBanco = e.name === 'MongoServerSelectionError' || e.name === 'MongoNetworkError' || e.name === 'MongooseError';
        res.status(ehErroBanco ? 503 : 500).json({
            success: false,
            message: ehErroBanco ? 'Falha na conexão com o banco de dados MongoDB.' : (e.message || 'Erro ao atualizar perfil.')
        });
    }
});

app.get('/api/membro/historico/:nickname', async (req, res) => {
    try {
        const membro = await User.findOne(
            { nickname: new RegExp('^' + req.params.nickname + '$', 'i') },
            'nickname cargo status emPlantao estadoTurno inicioPlantao segundosAcumulados fotoComprovanteAtiva comprovantesTurnoAtivo historicoTurnos historicoPromocoes historicoSorteios caixaEntrada'
        ).lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        const ultimoTurno = membro.historicoTurnos && membro.historicoTurnos.length > 0
            ? membro.historicoTurnos[membro.historicoTurnos.length - 1]
            : null;

        const resumoRank = await obterPosicaoEResumoRanking(membro.nickname);

        let dataCorteSemana = null;
        try {
            const configRanking = await ConfigSorteio.collection.findOne({ chave: 'config_ranking_semanal' });
            if (configRanking && configRanking.dataUltimoReset) {
                const ts = new Date(configRanking.dataUltimoReset).getTime();
                if (!isNaN(ts)) dataCorteSemana = ts;
            }
        } catch (eConf) {}

        let somaSemanaProgressiva = 0;
        const turnosProcessados = (membro.historicoTurnos || []).map(t => {
            const segs = (typeof t.segundosTotais === 'number' && !isNaN(t.segundosTotais) && t.segundosTotais > 0)
                ? t.segundosTotais
                : (t.duracao ? converterDuracaoParaSegundos(t.duracao) : 0);

            const tsTurno = t.data ? new Date(t.data).getTime() : 0;
            const pertenceSemana = !dataCorteSemana || (tsTurno > dataCorteSemana);
            const ehValidoRanking = t.manual === true ||
                String(t.motivoEncerramento || '').toLowerCase().includes('mestre') ||
                turnoEstaNoHorarioPermitido(t);

            const anteriorSemanaSegs = somaSemanaProgressiva;
            if (pertenceSemana && ehValidoRanking && segs > 0) {
                somaSemanaProgressiva += segs;
            }
            const resultanteSemanaSegs = somaSemanaProgressiva;

            return {
                ...t,
                segundosTotais: segs,
                duracao: t.duracao || converterSegundosParaDuracao(segs),
                posicaoRanking: t.posicaoRanking || resumoRank.posicao,
                horasSemanaAnterioresFormatado: converterSegundosParaDuracao(anteriorSemanaSegs),
                horasSemanaResultanteFormatado: converterSegundosParaDuracao(resultanteSemanaSegs),
                totalAcumuladoFormatado: converterSegundosParaDuracao(resultanteSemanaSegs)
            };
        });

        res.json({
            success: true,
            membro: {
                nickname: membro.nickname,
                cargo: membro.cargo || 'Privado',
                status: membro.status || 'Ativo',
                emPlantao: !!membro.emPlantao,
                estadoTurno: membro.estadoTurno || 'parado',
                inicioPlantao: membro.inicioPlantao || null,
                segundosAcumulados: membro.segundosAcumulados || 0,
                fotoComprovanteAtiva: membro.fotoComprovanteAtiva || '',
                comprovantesTurnoAtivo: membro.comprovantesTurnoAtivo || [],
                posicaoRanking: resumoRank.posicao,
                totalHorasRanking: resumoRank.totalFormatado,
                ultimoPlantao: ultimoTurno ? `Duração: ${ultimoTurno.duracao} em ${new Date(ultimoTurno.data).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}` : 'Nenhum plantão registado'
            },
            historicoTurnos: turnosProcessados,
            historicoPromocoes: membro.historicoPromocoes || [],
            historicoSorteios: membro.historicoSorteios || [],
            caixaEntrada: membro.caixaEntrada || []
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro ao carregar histórico.' });
    }
});

app.post('/api/membro/salvar-subscricao-push', async (req, res) => {
    try {
        const { nickname, subscription } = req.body;
        if (!nickname || !subscription) return res.status(400).json({ success: false, message: 'Dados incompletos.' });

        await User.updateOne(
            { nickname: new RegExp('^' + nickname.trim() + '$', 'i') },
            { $set: { pushSubscription: subscription } }
        );

        res.json({ success: true, message: 'Subscrição push guardada com sucesso!' });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro no servidor.' });
    }
});

app.post('/api/admin/disparar-acao', async (req, res) => {
    try {
        const { adminNickname, tituloAcao, descricaoAcao, titulo, descricao } = req.body;
        const tituloFinal = tituloAcao || titulo || 'ALERTA DE AÇÃO';
        const descricaoFinal = descricaoAcao || descricao || 'Convocação urgente do Comando! Apresente-se imediatamente.';

        if (adminNickname) {
            const adminUser = await User.findOne({ nickname: new RegExp('^' + adminNickname + '$', 'i') }, 'role cargo').lean();
            const cargoAdmin = adminUser ? (adminUser.cargo || '') : '';
            const ehAdminValido = adminUser && (adminUser.role === 'admin' || cargoAdmin === 'General' || cargoAdmin === 'Coronel All');

            if (!ehAdminValido) {
                return res.status(403).json({ success: false, message: 'Acesso negado. Apenas o Comando Superior (General ou Coronel All) pode disparar ações.' });
            }
        }

        const alertaId = 'acao_' + Date.now();
        const membrosComPush = await User.find({ pushSubscription: { $exists: true, $ne: null } }, '_id pushSubscription').lean();
        const payload = JSON.stringify({
            id: alertaId,
            tag: alertaId,
            title: `🚨 AÇÃO: ${tituloFinal}`,
            body: descricaoFinal,
            url: '/dashboard.html'
        });

        let enviados = 0;
        for (const membro of membrosComPush) {
            if (membro.pushSubscription && membro.pushSubscription.endpoint) {
                try {
                    await webpush.sendNotification(membro.pushSubscription, payload);
                    enviados++;
                } catch (err) {
                    // Se a subscription expirou ou foi cancelada no navegador (410/404), remove do banco
                    if (err.statusCode === 410 || err.statusCode === 404) {
                        await User.updateOne({ _id: membro._id }, { $unset: { pushSubscription: 1 } });
                    }
                }
            }
        }

        const notifGeral = {
            titulo: `🚨 ALERTA DE AÇÃO: ${tituloFinal}`,
            mensagem: descricaoFinal,
            data: new Date()
        };
        await User.updateMany(
            {},
            {
                $push: {
                    caixaEntrada: {
                        $each: [notifGeral],
                        $slice: -30
                    }
                }
            }
        );

        io.emit('tocar_alarme_acao', {
            id: alertaId,
            tag: alertaId,
            titulo: tituloFinal,
            descricao: descricaoFinal
        });
        io.emit('atualizar_status_geral_tropa');

        await registarLogAdmin(adminNickname || 'Comando', 'Alarme Geral Disparado', `Ação: ${tituloFinal}`);
        res.json({ success: true, message: `Alerta disparado para ${enviados} operacional(is)!`, enviados });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao disparar ação: ' + e.message });
    }
});

// --- ROTA DE STATUS DE PLANTÃO (CHECK-IN / PAUSA / RETOMADA) ---
app.put('/api/membro/status-plantao', async (req, res) => {
    try {
        const { nickname, emPlantao, estadoTurno, inicioPlantao, segundosAcumulados, fotoComprovanteAtiva } = req.body;
        if (!nickname) return res.status(400).json({ success: false, message: 'Nickname obrigatório.' });

        const membroAtual = await User.findOne(
            { nickname: new RegExp('^' + String(nickname).trim() + '$', 'i')},
            'emPlantao estadoTurno inicioPlantao segundosAcumulados cargo fotoComprovanteAtiva'
        );
        if (!membroAtual) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        const estadoTurnoDestino = estadoTurno || (emPlantao ? 'ativo' : 'parado');
        const ehInicioDeNovoTurno = (membroAtual.estadoTurno === 'parado' || !membroAtual.estadoTurno || segundosAcumulados === 0) && estadoTurnoDestino === 'ativo';
        const ehNovoTurno = ehInicioDeNovoTurno;

        // Ao INICIAR um novo plantão (vindo de parado), valida estritamente a janela regulamentar de Brasília (17:00 às 02:00)
        if (ehInicioDeNovoTurno) {
            const comp = obterComponentesBrasilia(new Date());
            const hora = comp.hora;
            const dentroDoHorario = (hora >= 17 && hora <= 23) || (hora >= 0 && hora < 2);

            if (!dentroDoHorario) {
                return res.status(400).json({
                    success: false,
                    message: 'Horário bloqueado! Plantões só podem ser iniciados no horário regulamentar: das 17:00 até às 02:00 (horário oficial de Brasília / America/Sao_Paulo).'
                });
            }
        }

        const updateData = {
            estadoTurno: estadoTurnoDestino
        };

        // Garante a definição segura de segundosConsolidados em todo o ciclo de vida da requisição
        let segundosConsolidados = Math.max(0, Number(membroAtual.segundosAcumulados || 0));

        if (ehInicioDeNovoTurno) {
            // Início rigorosamente limpo em UTC ms
            segundosConsolidados = 0;
            updateData.emPlantao = true;
            updateData.inicioPlantao = new Date(inicioPlantao ? Number(inicioPlantao) : Date.now());
            updateData.segundosAcumulados = 0;
            updateData.comprovantesTurnoAtivo = [];
            if (fotoComprovanteAtiva !== undefined) {
                updateData.fotoComprovanteAtiva = fotoComprovanteAtiva;
            }
        } else {
            if (estadoTurnoDestino === 'parado') {
                updateData.emPlantao = false;
                updateData.inicioPlantao = null;
                updateData.segundosAcumulados = 0;
                updateData.fotoComprovanteAtiva = '';
                updateData.comprovantesTurnoAtivo = [];
            } else if (estadoTurnoDestino === 'pausado') {
                // Ao pausar: acumula tempo decorrido do trecho ativo atual e zera inicioPlantao
                if (membroAtual.estadoTurno === 'ativo' && membroAtual.inicioPlantao) {
                    const decorridoTrecho = calcularSegundosValidosNoHorario(membroAtual.inicioPlantao, Date.now());
                    segundosConsolidados += decorridoTrecho;
                }
                updateData.emPlantao = true;
                updateData.inicioPlantao = null;
                updateData.segundosAcumulados = segundosConsolidados;
                if (fotoComprovanteAtiva !== undefined) {
                    updateData.fotoComprovanteAtiva = fotoComprovanteAtiva;
                }
            } else if (estadoTurnoDestino === 'ativo') {
                // Ao retomar da pausa: marca novo inicioPlantao agora com base nos segundos já consolidados
                updateData.emPlantao = true;
                updateData.inicioPlantao = new Date(Date.now());
                updateData.segundosAcumulados = segundosConsolidados;

                if (fotoComprovanteAtiva !== undefined) {
                    updateData.fotoComprovanteAtiva = fotoComprovanteAtiva;
                }
            }
        }

        // Purga preventiva de dados pesados se o documento atual já tiver histórico extenso
        if (membroAtual.historicoTurnos && membroAtual.historicoTurnos.length > 40) {
            await limparDocumentoUsuarioSobrecarga(membroAtual._id);
        }

        try {
            await User.updateOne(
                { _id: membroAtual._id },
                { $set: updateData }
            );
        } catch (errUpdate) {
            // Se estourar os 16MB (código 10334 ou BSONObj size), executa expurgo atômico e conclui imediatamente sem travar
            if (errUpdate.code === 10334 || String(errUpdate.message).includes('16793600') || String(errUpdate.message).includes('BSONObj size')) {
                console.warn(`[Documento > 16MB] Purga atômica executada para ${membroAtual.nickname}...`);
                await limparDocumentoUsuarioSobrecarga(membroAtual._id);
                if (updateData.fotoComprovanteAtiva && updateData.fotoComprovanteAtiva.length > 150000) {
                    updateData.fotoComprovanteAtiva = 'Comprovante consolidado';
                }
                await User.updateOne(
                    { _id: membroAtual._id },
                    { $set: updateData }
                );
            } else {
                throw errUpdate;
            }
        }

        // Ao dar check-in, registra a presença na etapa no BatePonto imediatamente
        if (ehNovoTurno) {
            try {
                const dataInicioRef = updateData.inicioPlantao || new Date();
                const etapaDeterminada = obterEtapaHorarioBrasilia(dataInicioRef) || 1;
                const dataCiclo = obterDataCicloBrasil(dataInicioRef.getTime());
                await BatePonto.findOneAndUpdate(
                    { usuario: membroAtual._id, data: dataCiclo, etapa: etapaDeterminada },
                    {
                        $set: {
                            nickname: membroAtual.nickname,
                            status: 'presente',
                            fotoComprovante: updateData.fotoComprovanteAtiva || membroAtual.fotoComprovanteAtiva || '',
                            emAndamento: true,
                            dataRegistro: new Date()
                        },
                        $setOnInsert: {
                            duracao: '00:00:00',
                            segundosTotais: 0
                        }
                    },
                    { upsert: true, returnDocument: 'after' }
                );
            } catch (errBatePonto) {
                console.error("Aviso ao persistir check-in no BatePonto:", errBatePonto.message);
            }
        } else if (estadoTurnoDestino === 'pausado') {
            // Ao pausar, consolida o tempo acumulado no registro correspondente do BatePonto
            try {
                const etapaDeterminada = obterEtapaHorarioBrasilia() || 1;
                const dataCiclo = obterDataCicloBrasil();
                const duracaoConsolidada = converterSegundosParaDuracao(segundosConsolidados);
                await BatePonto.findOneAndUpdate(
                    { usuario: membroAtual._id, data: dataCiclo, etapa: etapaDeterminada },
                    {
                        $set: {
                            nickname: membroAtual.nickname,
                            status: 'presente',
                            duracao: duracaoConsolidada,
                            segundosTotais: segundosConsolidados,
                            fotoComprovante: updateData.fotoComprovanteAtiva || membroAtual.fotoComprovanteAtiva || '',
                            emAndamento: false,
                            dataRegistro: new Date()
                        }
                    },
                    { upsert: true, returnDocument: 'after' }
                );
            } catch (errBatePonto) {
                console.error("Aviso ao consolidar pausa no BatePonto:", errBatePonto.message);
            }
        } else if (membroAtual.estadoTurno === 'pausado' && estadoTurnoDestino === 'ativo') {
            // Ao retomar, marca o ponto como em andamento novamente
            try {
                const etapaDeterminada = obterEtapaHorarioBrasilia() || 1;
                const dataCiclo = obterDataCicloBrasil();
                await BatePonto.findOneAndUpdate(
                    { usuario: membroAtual._id, data: dataCiclo, etapa: etapaDeterminada },
                    {
                        $set: {
                            nickname: membroAtual.nickname,
                            status: 'presente',
                            fotoComprovante: updateData.fotoComprovanteAtiva || membroAtual.fotoComprovanteAtiva || '',
                            emAndamento: true,
                            dataRegistro: new Date()
                        }
                    },
                    { upsert: true, returnDocument: 'after' }
                );
            } catch (errBatePonto) {
                console.error("Aviso ao atualizar retomada no BatePonto:", errBatePonto.message);
            }
        }

        const payloadTurnoStatus = {
            nickname: String(nickname).toLowerCase().trim(),
            estadoTurno: estadoTurnoDestino,
            emPlantao: updateData.emPlantao,
            inicioPlantao: updateData.inicioPlantao ? new Date(updateData.inicioPlantao).getTime() : null,
            segundosAcumulados: updateData.segundosAcumulados
        };

        io.emit('operacional:turno_atualizado', payloadTurnoStatus);
        io.emit('atualizar_estado_turno_usuario', payloadTurnoStatus);
        io.emit('ranking:atualizado');
        io.emit('atualizar_status_geral_tropa');

        res.json({
            success: true,
            message: 'Estado do turno sincronizado com sucesso!',
            estado: updateData
        });
    } catch (e) {
        console.error("Erro ao atualizar status-plantao:", e);
        const ehTamanhoBson = e.code === 10334 || String(e.message).includes('16793600') || String(e.message).includes('BSONObj size');
        res.status(ehTamanhoBson ? 413 : 500).json({
            success: false,
            message: ehTamanhoBson
                ? 'Limite de armazenamento do documento excedido. A purga automática foi ativada, tente novamente.'
                : (e.message || 'Erro ao atualizar status do turno na conta.')
        });
    }
});

// --- ROTA DE VERIFICAÇÃO A CADA 1 HORA PARA PROSSEGUIR NO TURNO (IDEMPOTENTE) ---
const _confirmacoesVerifEmCurso = new Set();
app.post('/api/membro/turno/verificacao-prosseguir', async (req, res) => {
    const chaveLock = String((req.body && req.body.nickname) || '').trim().toLowerCase();
    try {
        const { nickname, comprovante } = req.body;
        if (!nickname) return res.status(400).json({ success: false, message: 'Nickname obrigatório.' });
        if (_confirmacoesVerifEmCurso.has(chaveLock)) {
            return res.json({ success: true, jaConfirmado: true, message: 'Verificação já está sendo processada.' });
        }
        _confirmacoesVerifEmCurso.add(chaveLock);

        const membro = await User.findOne(
            { nickname: new RegExp('^' + String(nickname).trim() + '$', 'i') } );
// Endpoint mantido apenas para compatibilidade de rotas antigas
app.post('/api/membro/turno/verificacao-hora', (req, res) => {
    res.json({
        success: true,
        message: 'O turno utiliza apenas 1 print no check-in e 1 print no check-out.'
    });
});

// --- ROTA DE CHECK-OUT E REGISTO DE TURNO (INTEGRADA COM BATEPONTO) ---
app.post('/api/membro/turno', async (req, res) => {
    try {
        const { nickname, duracao, segundosTotais, fotoComprovante, comprovantesVerificacao } = req.body;
        if (!nickname) return res.status(400).json({ success: false, message: 'Nickname não fornecido.' });

        const membroDoc = await User.findOne(
            { nickname: new RegExp('^' + String(nickname).trim() + '$', 'i')},
            '_id nickname cargo emPlantao estadoTurno inicioPlantao segundosAcumulados fotoComprovanteAtiva comprovantesTurnoAtivo'
        );
        if (!membroDoc) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        // Trava estrita contra duplicidade: se o turno já foi encerrado e computado, rejeita nova inserção
        if (membroDoc.estadoTurno === 'parado' && !membroDoc.emPlantao) {
            return res.status(400).json({
                success: false,
                jaFinalizado: true,
                message: 'Este turno já foi finalizado e registrado no sistema anteriormente.'
            });
        }

        const agoraServidor = new Date();
        let dataInicioReal = null;

        if (membroDoc.inicioPlantao && !isNaN(new Date(membroDoc.inicioPlantao).getTime())) {
            dataInicioReal = new Date(membroDoc.inicioPlantao);
        } else if (req.body.inicioPlantao && !isNaN(new Date(req.body.inicioPlantao).getTime())) {
            dataInicioReal = new Date(req.body.inicioPlantao);
        }

        // Validação estrita: cálculo no servidor pela diferença real de timestamps em America/Sao_Paulo
        let segundosValidosServidor = Number(membroDoc.segundosAcumulados || 0);
        if (membroDoc.estadoTurno === 'ativo' && membroDoc.inicioPlantao) {
            const decorridoJanela = calcularSegundosValidosNoHorario(membroDoc.inicioPlantao, agoraServidor.getTime());
            if (decorridoJanela > 0) segundosValidosServidor += decorridoJanela;
        }

        let segundosCliente = parseInt(segundosTotais, 10) || 0;
        if (segundosCliente <= 0 && duracao) {
            segundosCliente = converterDuracaoParaSegundos(duracao);
        }

        // Blindagem contra manipulação ou horas infladas: prevalece a apuração estrita dos timestamps no servidor
        let segundosFinais = segundosValidosServidor;
        if (segundosCliente > 0 && segundosValidosServidor > 0) {
            // Permite no máximo pequena oscilação de 15 segundos decorrente de latência de rede
            segundosFinais = Math.min(segundosCliente, segundosValidosServidor + 15);
        } else if (segundosValidosServidor <= 0 && segundosCliente > 0) {
            segundosFinais = segundosCliente;
        }

        // REGRA DE CONGELAMENTO EM 3 HORAS (10.800 SEGUNDOS) ATÉ CONFIRMAÇÃO:
        // Se a verificação foi confirmada, conta todo o tempo ativo real sem teto de 3h.
        // Se não foi confirmada, trava rigorosamente em no máximo 10.800s (03:00:00).
        const LIMITE_3H_SEGUNDOS = 3 * 3600;
        const comprovantesRecebidos = Array.isArray(comprovantesVerificacao) ? comprovantesVerificacao : [];
        const comprovantesBanco = Array.isArray(membroDoc.comprovantesTurnoAtivo) ? membroDoc.comprovantesTurnoAtivo : [];
        const teveVerificacao3h = comprovantesRecebidos.some(c => String(c.tipo || '').includes('3 Horas')) ||
            comprovantesBanco.some(c => String(c.tipo || '').includes('3 Horas'));

        if (segundosFinais >= LIMITE_3H_SEGUNDOS && !teveVerificacao3h) {
            segundosFinais = LIMITE_3H_SEGUNDOS;
        }

        if (segundosFinais < 5) {
            segundosFinais = 5;
        }

        // Se dataInicioReal estiver ausente/inválida, for posterior ao fim ou o intervalo bruto for menor que o tempo homologado (ex.: pausa/retomada), alinha pelo tempo real executado
        const intervaloBrutoSegs = (dataInicioReal && !isNaN(dataInicioReal.getTime()))
            ? Math.floor((agoraServidor.getTime() - dataInicioReal.getTime()) / 1000)
            : 0;
        if (!dataInicioReal || isNaN(dataInicioReal.getTime()) || dataInicioReal.getTime() >= agoraServidor.getTime() || intervaloBrutoSegs < segundosFinais) {
            dataInicioReal = new Date(agoraServidor.getTime() - (segundosFinais * 1000));
        }

        const duracaoFormatada = converterSegundosParaDuracao(segundosFinais);
        const comprovanteFinal = (fotoComprovante && String(fotoComprovante).trim() !== '')
            ? fotoComprovante
            : (membroDoc.fotoComprovanteAtiva || 'Comprovante Padrão / Validado');

        const listaComprovantes = Array.isArray(comprovantesVerificacao) && comprovantesVerificacao.length > 0
            ? comprovantesVerificacao
            : (Array.isArray(membroDoc.comprovantesTurnoAtivo) ? membroDoc.comprovantesTurnoAtivo : []);

        // Calcula a posição no ranking e o total resultante após a homologação
        const resumoRank = await obterPosicaoEResumoRanking(nickname);

        const intervaloSegs = Math.max(0, Math.floor((agoraServidor.getTime() - dataInicioReal.getTime()) / 1000));
        const intervaloFormatado = converterSegundosParaDuracao(intervaloSegs);

        const diferencaPausaSegundos = Math.max(0, intervaloSegs - segundosFinais);
        const pausaTexto = diferencaPausaSegundos > 30 ? converterSegundosParaDuracao(diferencaPausaSegundos) : '00:00:00';

        const novoTurno = {
            data: agoraServidor,
            inicioEm: dataInicioReal,
            fimEm: agoraServidor,
            duracao: duracaoFormatada,
            segundosTotais: segundosFinais,
            posicaoRanking: resumoRank.posicao,
            totalAcumuladoFormatado: resumoRank.totalFormatado,
            ajustePausaFormatado: pausaTexto,
            motivoEncerramento: 'Check-out pelo Operacional',
            fotoComprovante: comprovanteFinal,
            comprovantesVerificacao: listaComprovantes
        };

        // 1. Atualiza no User com trava atômica de estado para impedir gravação duplicada
        try {
            const resUpdateUser = await User.updateOne(
                { _id: membroDoc._id, $or: [{ emPlantao: true }, { estadoTurno: { $in: ['ativo', 'pausado'] } }] },
                {
                    $push: {
                        historicoTurnos: {
                            $each: [novoTurno],
                            $slice: -60
                        }
                    },
                    $set: {
                        emPlantao: false,
                        estadoTurno: 'parado',
                        inicioPlantao: null,
                        segundosAcumulados: 0,
                        fotoComprovanteAtiva: '',
                        comprovantesTurnoAtivo: []
                    }
                }
            );

            if (resUpdateUser.matchedCount === 0) {
                return res.status(400).json({
                    success: false,
                    jaFinalizado: true,
                    message: 'O turno já havia sido encerrado e salvo no sistema.'
                });
            }
        } catch (errTurnoUser) {
            if (errTurnoUser.code === 10334 || String(errTurnoUser.message).includes('16793600') || String(errTurnoUser.message).includes('BSONObj size')) {
                await limparDocumentoUsuarioSobrecarga(membroDoc._id);
                const resRetry = await User.updateOne(
                    { _id: membroDoc._id, $or: [{ emPlantao: true }, { estadoTurno: { $in: ['ativo', 'pausado'] } }] },
                    {
                        $push: {
                            historicoTurnos: {
                                $each: [novoTurno],
                                $slice: -60
                            }
                        },
                        $set: {
                            emPlantao: false,
                            estadoTurno: 'parado',
                            inicioPlantao: null,
                            segundosAcumulados: 0,
                            fotoComprovanteAtiva: '',
                            comprovantesTurnoAtivo: []
                        }
                    }
                );
                if (resRetry.matchedCount === 0) {
                    return res.status(400).json({
                        success: false,
                        jaFinalizado: true,
                        message: 'O turno já havia sido encerrado e salvo no sistema.'
                    });
                }
            } else {
                throw errTurnoUser;
            }
        }

        // 2. Persiste e acumula no modelo BatePonto na etapa regulamentar
        const dataInicioRef = membroDoc.inicioPlantao ? new Date(membroDoc.inicioPlantao) : new Date();
        const etapaDeterminada = obterEtapaHorarioBrasilia(dataInicioRef) || obterEtapaHorarioBrasilia(new Date()) || 1;
        const dataCiclo = obterDataCicloBrasil(dataInicioRef.getTime());

        try {
            const pontoExistente = await BatePonto.findOne({ usuario: membroDoc._id, data: dataCiclo, etapa: etapaDeterminada });
            let segundosTotaisEtapa = segundosFinais;
            if (pontoExistente && pontoExistente.segundosTotais && !pontoExistente.emAndamento) {
                segundosTotaisEtapa += pontoExistente.segundosTotais;
            }
            const duracaoEtapaFormatada = converterSegundosParaDuracao(segundosTotaisEtapa);

            await BatePonto.findOneAndUpdate(
                { usuario: membroDoc._id, data: dataCiclo, etapa: etapaDeterminada },
                {
                    $set: {
                        nickname: membroDoc.nickname,
                        status: 'presente',
                        duracao: duracaoEtapaFormatada,
                        segundosTotais: segundosTotaisEtapa,
                        fotoComprovante: comprovanteFinal,
                        emAndamento: false,
                        dataRegistro: new Date()
                    }
                },
                { upsert: true, returnDocument: 'after' }
            );
        } catch (errBatePonto) {
            console.error("Aviso ao persistir no BatePonto:", errBatePonto.message);
        }

        const inicioBrtStr = dataInicioReal.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const fimBrtStr = agoraServidor.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', second: '2-digit' });

        io.emit('operacional:turno_atualizado', {
            nickname: String(nickname).toLowerCase().trim(),
            estadoTurno: 'parado',
            emPlantao: false,
            duracao: duracaoFormatada,
            segundosTotais: segundosFinais
        });
        io.emit('atualizar_estado_turno_usuario', { nickname: String(nickname).toLowerCase().trim(), estadoTurno: 'parado', emPlantao: false });
        io.emit('ranking:atualizado');
        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(
            membroDoc.nickname,
            'Registo de Turno',
            `Início: ${inicioBrtStr} | Fim: ${fimBrtStr} (Brasília) | Intervalo: ${intervaloFormatado} | Duração homologada: ${duracaoFormatada} | Verificações: ${listaComprovantes.length} | Etapa ${etapaDeterminada}`
        );

        res.json({
            success: true,
            message: 'Turno validado e registado com sucesso!',
            turno: novoTurno,
            etapa: etapaDeterminada
        });
    } catch (error) {
        console.error("Erro ao guardar turno:", error);
        res.status(500).json({ success: false, message: 'Erro ao guardar turno: ' + error.message });
    }
});

// --- ROTAS DE GESTÃO DE CARTEIRA E MISSÕES PELO ADMIN ---
// --- LISTA GERAL DE SALDOS E CARTEIRAS PARA O PAINEL ADM ---
app.get('/api/admin/carteiras', async (req, res) => {
    try {
        const membros = await User.find({}, 'nickname cargo status carteiraSaldo').lean();
        const lista = membros.map(m => ({
            _id: m._id,
            nickname: m.nickname,
            cargo: m.cargo || 'Privado',
            status: m.status || 'ativo',
            saldo: typeof m.carteiraSaldo === 'number' ? m.carteiraSaldo : 0
        }));

        // Ordena por maior saldo primeiro
        lista.sort((a, b) => b.saldo - a.saldo);

        const totalAcumuladoGeral = lista.reduce((acc, curr) => acc + curr.saldo, 0);

        res.json({
            success: true,
            totalAcumuladoGeral,
            totalMembros: lista.length,
            carteiras: lista
        });
    } catch (e) {
        console.error("Erro ao listar carteiras:", e);
        res.status(500).json({ success: false, message: 'Erro ao carregar lista de carteiras.' });
    }
});

app.get('/api/admin/membro/carteira/:id', async (req, res) => {
    try {
        const { id } = req.params;
        let query = { _id: id };
        if (!id.match(/^[0-9a-fA-F]{24}$/)) {
            query = { nickname: new RegExp('^' + decodeURIComponent(id) + '$', 'i') };
        }

        const membro = await User.findOne(query, 'nickname cargo carteiraSaldo historicoMissoes').lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        res.json({
            success: true,
            nickname: membro.nickname,
            cargo: membro.cargo || 'Privado',
            saldo: membro.carteiraSaldo !== undefined ? membro.carteiraSaldo : 0,
            historicoMissoes: membro.historicoMissoes || []
        });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao carregar carteira do membro.' });
    }
});

app.put('/api/admin/membro/carteira/resetar/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { adminNickname } = req.body;

        const membro = await User.findById(id, 'nickname carteiraSaldo').lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        const saldoPago = membro.carteiraSaldo || 0;

        await User.updateOne(
            { _id: id },
            { $set: { carteiraSaldo: 0 } }
        );

        // Notificação individual exclusiva de pagamento para o membro beneficiado
        await enviarNotificacaoMembro(membro._id, {
            titulo: '💰 Pagamento de Saldo Efetuado!',
            mensagem: `O Comando efetuou o pagamento do seu saldo acumulado de <b>R$ ${saldoPago.toLocaleString('pt-BR')}</b>. A carteira foi reiniciada para R$ 0,00.`,
            tag: 'pagamento_carteira_' + Date.now(),
            url: '/dashboard.html'
        });

        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(adminNickname || 'Comando', 'Pagamento de Carteira', `Efetuado pagamento de R$ ${saldoPago} para ${membro.nickname} e saldo zerado.`);

        res.json({ success: true, message: `Pagamento registado e carteira de ${membro.nickname} zerada com sucesso!` });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao processar pagamento.' });
    }
});

// --- ROTAS DE CONFIGURAÇÃO DE HORAS PARA PROVAS (SARGENTO, TENENTE, MAJOR) ---
async function obterConfigHorasProvas() {
    let config = await ConfigSorteio.collection.findOne({ chave: 'config_provas_horas' });
    if (!config) {
        return { sargento: 10, tenente: 30, major: 50, coronel: 100 };
    }
    return {
        sargento: typeof config.sargento === 'number' ? config.sargento : 10,
        tenente: typeof config.tenente === 'number' ? config.tenente : 30,
        major: typeof config.major === 'number' ? config.major : 50,
        coronel: typeof config.coronel === 'number' ? config.coronel : 100
    };
}

app.get('/api/admin/config/provas-horas', async (req, res) => {
    try {
        const horas = await obterConfigHorasProvas();
        res.json({ success: true, ...horas });
    } catch (e) {
        console.error("Erro ao buscar configuração de horas das provas:", e);
        res.json({ success: true, sargento: 10, tenente: 30, major: 50, coronel: 100 });
    }
});

app.post('/api/admin/config/provas-horas', async (req, res) => {
    try {
        const { adminNickname, sargento, tenente, major, coronel } = req.body;

        const valSarg = Math.max(1, parseInt(sargento, 10) || 10);
        const valTen = Math.max(1, parseInt(tenente, 10) || 30);
        const valMaj = Math.max(1, parseInt(major, 10) || 50);
        const valCor = Math.max(1, parseInt(coronel, 10) || 100);

        if (adminNickname) {
            const adminUser = await User.findOne({ nickname: new RegExp('^' + adminNickname + '$', 'i') }, 'role cargo').lean();
            const cargoAdmin = adminUser ? (adminUser.cargo || '') : '';
            const ehAdminValido = adminUser && (adminUser.role === 'admin' || cargoAdmin === 'General' || cargoAdmin === 'Coronel All');
            if (!ehAdminValido) {
                return res.status(403).json({ success: false, message: 'Acesso negado. Apenas o Comando Superior pode alterar as horas das provas.' });
            }
        }

        await ConfigSorteio.collection.updateOne(
            { chave: 'config_provas_horas' },
            {
                $set: {
                    chave: 'config_provas_horas',
                    sargento: valSarg,
                    tenente: valTen,
                    major: valMaj,
                    coronel: valCor,
                    atualizadoPor: adminNickname || 'Comando',
                    data: new Date()
                }
            },
            { upsert: true }
        );

        await registarLogAdmin(
            adminNickname || 'Comando',
            'Configurou Horas de Exame',
            `Horas exigidas: Sargento (${valSarg}h), Tenente (${valTen}h), Major (${valMaj}h), Coronel (${valCor}h)`
        );

        io.emit('atualizar_config_provas', { sargento: valSarg, tenente: valTen, major: valMaj, coronel: valCor });
        io.emit('atualizar_status_geral_tropa');

        res.json({
            success: true,
            message: 'Horas mínimas para exames salvas com sucesso!',
            horas: { sargento: valSarg, tenente: valTen, major: valMaj, coronel: valCor }
        });
    } catch (e) {
        console.error("Erro ao salvar horas das provas:", e);
        res.status(500).json({ success: false, message: 'Erro ao salvar horas de provas.' });
    }
});

// --- ROTAS DE CONFIGURAÇÃO DE PREMIAÇÃO DA TROPA (1º, 2º E 3º LUGAR) ---
app.get('/api/admin/config/premiacao-tropa', async (req, res) => {
    try {
        const config = await ConfigSorteio.collection.findOne({ chave: 'premiacao_tropa' });
        res.json({
            success: true,
            primeiro: config && typeof config.primeiro === 'number' ? config.primeiro : 25000,
            segundo: config && typeof config.segundo === 'number' ? config.segundo : 15000,
            terceiro: config && typeof config.terceiro === 'number' ? config.terceiro : 10000
        });
    } catch (e) {
        console.error("Erro ao carregar configuração de premiação da tropa:", e);
        res.json({ success: true, primeiro: 25000, segundo: 15000, terceiro: 10000 });
    }
});

app.post('/api/admin/config/premiacao-tropa', async (req, res) => {
    try {
        const { adminNickname, primeiro, segundo, terceiro } = req.body;

        const val1 = Math.max(0, parseInt(primeiro, 10) || 0);
        const val2 = Math.max(0, parseInt(segundo, 10) || 0);
        const val3 = Math.max(0, parseInt(terceiro, 10) || 0);

        if (adminNickname) {
            const adminUser = await User.findOne({ nickname: new RegExp('^' + adminNickname + '$', 'i') }, 'role cargo').lean();
            const cargoAdmin = adminUser ? (adminUser.cargo || '') : '';
            const ehAdminValido = adminUser && (adminUser.role === 'admin' || cargoAdmin === 'General' || cargoAdmin === 'Coronel All');
            if (!ehAdminValido) {
                return res.status(403).json({ success: false, message: 'Acesso negado. Apenas o Comando Superior pode alterar as premiações.' });
            }
        }

        await ConfigSorteio.collection.updateOne(
            { chave: 'premiacao_tropa' },
            {
                $set: {
                    chave: 'premiacao_tropa',
                    primeiro: val1,
                    segundo: val2,
                    terceiro: val3,
                    atualizadoPor: adminNickname || 'Comando',
                    data: new Date()
                }
            },
            { upsert: true }
        );

        await registarLogAdmin(
            adminNickname || 'Comando',
            'Configurou Premiação da Tropa',
            `Novas premiações: 1º R$ ${val1.toLocaleString('pt-BR')} | 2º R$ ${val2.toLocaleString('pt-BR')} | 3º R$ ${val3.toLocaleString('pt-BR')}`
        );

        io.emit('atualizar_premiacao_tropa', { primeiro: val1, segundo: val2, terceiro: val3 });
        io.emit('atualizar_status_geral_tropa');

        res.json({
            success: true,
            message: 'Premiações da tropa atualizadas com sucesso!',
            premios: { primeiro: val1, segundo: val2, terceiro: val3 }
        });
    } catch (e) {
        console.error("Erro ao salvar premiação da tropa:", e);
        res.status(500).json({ success: false, message: 'Erro ao salvar premiações da tropa.' });
    }
});

app.get('/api/admin/config/missao-valor', async (req, res) => {
    try {
        const config = await ConfigSorteio.collection.findOne({ chave: 'valor_missao_diaria' });
        res.json({ success: true, valor: config ? config.valor : 50000 });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao buscar configuração.' });
    }
});

app.post('/api/admin/config/missao-valor', async (req, res) => {
    try {
        const { adminNickname, novoValor } = req.body;
        const valorNumerico = Number(novoValor);

        if (isNaN(valorNumerico) || valorNumerico < 0) {
            return res.status(400).json({ success: false, message: 'Valor inválido.' });
        }

        await ConfigSorteio.collection.updateOne(
            { chave: 'valor_missao_diaria' },
            {
                $set: {
                    chave: 'valor_missao_diaria',
                    valor: valorNumerico,
                    atualizadoPor: adminNickname || 'Comando',
                    data: new Date()
                }
            },
            { upsert: true }
        );

        io.emit('atualizar_config_missoes', { valor: valorNumerico });
        io.emit('atualizar_status_geral_tropa');

        await registarLogAdmin(adminNickname || 'Comando', 'Atualizou Valor da Missão', `Novo valor configurado: R$ ${valorNumerico.toLocaleString('pt-BR')}`);
        res.json({ success: true, message: 'Valor das missões diárias atualizado com sucesso!' });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao salvar configuração.' });
    }
});

// --- ROTA DE BONIFICAÇÃO DE PLANTÃO NA CARTEIRA (INDIVIDUAL E COLETIVA) ---
app.post('/api/admin/carteira/bonificar', async (req, res) => {
    try {
        const { adminNickname, modo, targetNickname, valor, tipo, observacao } = req.body;
        const valorNumerico = Math.max(1, parseInt(valor, 10) || 0);

        if (valorNumerico <= 0) {
            return res.status(400).json({ success: false, message: 'Informe um valor válido maior que zero.' });
        }

        const categoriaTipo = tipo || 'Bônus de Plantão';
        const autor = adminNickname || 'Comando';
        const obsFinal = observacao ? String(observacao).trim() : '';
        const cicloAtual = obterDataCicloBrasil();

        if (modo === 'individual') {
            if (!targetNickname) {
                return res.status(400).json({ success: false, message: 'Selecione o operacional a bonificar.' });
            }

            const membro = await User.findOne(
                { nickname: new RegExp('^' + escaparRegex(String(targetNickname).trim()) + '$', 'i') },
                '_id nickname carteiraSaldo'
            );

            if (!membro) {
                return res.status(404).json({ success: false, message: 'Membro não encontrado.' });
            }

            const registroExtrato = {
                data: new Date(),
                ciclo: cicloAtual,
                motivo: `${categoriaTipo}: +R$ ${valorNumerico.toLocaleString('pt-BR')}${obsFinal ? ` • Observação: ${obsFinal}` : ''}`,
                tipo: categoriaTipo,
                valor: valorNumerico,
                autor: autor,
                comprovante: ''
            };

            await User.updateOne(
                { _id: membro._id },
                {
                    $inc: { carteiraSaldo: valorNumerico },
                    $push: {
                        historicoMissoes: {
                            $each: [registroExtrato],
                            $slice: -40
                        }
                    }
                }
            );

            const textoMsgBonus = `Você recebeu uma bonificação de <b>R$ ${valorNumerico.toLocaleString('pt-BR')}</b> na sua carteira digital!<br><br><b>Responsável:</b> ${autor}${obsFinal ? `<br><b>Observação:</b> ${obsFinal}` : ''}`;

            await enviarNotificacaoMembro(membro._id, {
                titulo: `💳 ${categoriaTipo}!`,
                mensagem: textoMsgBonus,
                tag: 'bonus_' + Date.now(),
                url: '/dashboard.html'
            });

            await registarLogAdmin(
                autor,
                `Bonificação Individual (${categoriaTipo})`,
                `Creditado R$ ${valorNumerico.toLocaleString('pt-BR')} para ${membro.nickname}. Obs: ${obsFinal || 'Sem observações'}`
            );

            io.emit('atualizar_carteira_membro', { nickname: membro.nickname });
            io.emit('atualizar_status_geral_tropa');

            return res.json({
                success: true,
                message: `Bonificação de R$ ${valorNumerico.toLocaleString('pt-BR')} creditada com sucesso para ${membro.nickname}!`,
                membrosContemplados: 1,
                totalDistribuido: valorNumerico
            });
        } else if (modo === 'coletivo') {
            // Bonifica TODOS que estiverem com plantão aberto no momento (emPlantao: true ou estadoTurno: 'ativo')
            const membrosEmPlantao = await User.find(
                { $or: [{ emPlantao: true }, { estadoTurno: 'ativo' }] },
                '_id nickname'
            ).lean();

            if (membrosEmPlantao.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Nenhum operacional está em plantão ativo no momento para receber a bonificação coletiva.'
                });
            }

            const ids = membrosEmPlantao.map(m => m._id);
            const registroExtratoColetivo = {
                data: new Date(),
                ciclo: cicloAtual,
                motivo: `${categoriaTipo} (Coletivo): +R$ ${valorNumerico.toLocaleString('pt-BR')}${obsFinal ? ` • Observação: ${obsFinal}` : ''}`,
                tipo: categoriaTipo,
                valor: valorNumerico,
                autor: autor,
                comprovante: ''
            };

            await User.updateMany(
                { _id: { $in: ids } },
                {
                    $inc: { carteiraSaldo: valorNumerico },
                    $push: {
                        historicoMissoes: {
                            $each: [registroExtratoColetivo],
                            $slice: -40
                        }
                    }
                }
            );

            // Notifica individualmente cada membro bonificado com formatação espaçada
            for (const m of membrosEmPlantao) {
                const msgColetiva = `O Comando creditou <b>R$ ${valorNumerico.toLocaleString('pt-BR')}</b> para todo o efetivo em plantão!<br><br><b>Responsável:</b> ${autor}${obsFinal ? `<br><b>Observação:</b> ${obsFinal}` : ''}`;
                await enviarNotificacaoMembro(m._id, {
                    titulo: `💳 ${categoriaTipo} (Coletivo)!`,
                    mensagem: msgColetiva,
                    tag: 'bonus_col_' + Date.now(),
                    url: '/dashboard.html'
                });
            }

            const totalDistribuido = valorNumerico * membrosEmPlantao.length;

            await registarLogAdmin(
                autor,
                `Bonificação Coletiva (${categoriaTipo})`,
                `Distribuído R$ ${valorNumerico.toLocaleString('pt-BR')} para ${membrosEmPlantao.length} membros em plantão (Total: R$ ${totalDistribuido.toLocaleString('pt-BR')}). Obs: ${obsFinal || 'Geral'}`
            );

            io.emit('atualizar_status_geral_tropa');

            return res.json({
                success: true,
                message: `Bonificação coletiva enviada com sucesso! ${membrosEmPlantao.length} membro(s) em plantão receberam R$ ${valorNumerico.toLocaleString('pt-BR')} cada (Total: R$ ${totalDistribuido.toLocaleString('pt-BR')}).`,
                membrosContemplados: membrosEmPlantao.length,
                totalDistribuido
            });
        } else {
            return res.status(400).json({ success: false, message: 'Modo de bonificação inválido. Escolha "individual" ou "coletivo".' });
        }
    } catch (e) {
        console.error("Erro na bonificação de plantão:", e);
        res.status(500).json({ success: false, message: 'Erro interno ao processar bonificação: ' + e.message });
    }
});

// --- ROTA DE APLICAÇÃO DE ADVERTÊNCIA PELO ADM COM DESCONTO DE SALDO OPCIONAL ---
app.post('/api/admin/membro/advertir', async (req, res) => {
    try {
        const { adminNickname, targetId, targetNickname, motivo, observacao, tipoDesconto, valorLivre } = req.body;
        const autor = adminNickname || 'Comando';

        let query = null;
        if (targetId && String(targetId).match(/^[0-9a-fA-F]{24}$/)) {
            query = { _id: targetId };
        } else if (targetNickname) {
            query = { nickname: new RegExp('^' + escaparRegex(String(targetNickname).trim()) + '$', 'i') };
        }

        if (!query) {
            return res.status(400).json({ success: false, message: 'Operacional alvo não informado.' });
        }

        const membro = await User.findOne(query, '_id nickname cargo carteiraSaldo');
        if (!membro) {
            return res.status(404).json({ success: false, message: 'Operacional não encontrado.' });
        }

        const motivoFinal = motivo ? String(motivo).trim() : 'Infração Disciplinar';
        const obsFinal = observacao ? String(observacao).trim() : '';

        // Calcula o desconto de saldo solicitado
        let valorDesconto = 0;
        if (tipoDesconto === '1000') valorDesconto = 1000;
        else if (tipoDesconto === '500') valorDesconto = 500;
        else if (tipoDesconto === 'livre') valorDesconto = Math.max(0, parseInt(valorLivre, 10) || 0);

        const saldoAtual = Number(membro.carteiraSaldo || 0);
        let novoSaldo = saldoAtual;

        const updateOps = {};
        const cicloAtual = obterDataCicloBrasil();

        if (valorDesconto > 0) {
            novoSaldo = saldoAtual - valorDesconto;
            updateOps.$inc = { carteiraSaldo: -valorDesconto };

            const registroDesconto = {
                data: new Date(),
                ciclo: cicloAtual,
                motivo: `⚠️ Multa por Advertência: -R$ ${valorDesconto.toLocaleString('pt-BR')} (${motivoFinal})${obsFinal ? ` • Observação: ${obsFinal}` : ''}`,
                tipo: 'Multa Disciplinar',
                valor: -valorDesconto,
                autor: autor,
                comprovante: ''
            };

            updateOps.$push = {
                historicoMissoes: {
                    $each: [registroDesconto],
                    $slice: -40
                }
            };
        }

        if (Object.keys(updateOps).length > 0) {
            await User.updateOne({ _id: membro._id }, updateOps);
        }

        const valorDescontoFormatado = valorDesconto > 0 ? ` Desconto no saldo: <b>-R$ ${valorDesconto.toLocaleString('pt-BR')}</b>.` : '';
        const msgNotifAdv = `Você recebeu uma <b>Advertência Disciplinar</b> da administração.<br><br><b>Motivo:</b> ${motivoFinal}${obsFinal ? `<br><b>Observação:</b> ${obsFinal}` : ''}<br><b>Responsável:</b> ${autor}.${valorDescontoFormatado}`;

        await enviarNotificacaoMembro(membro._id, {
            titulo: '⚠️ Advertência Disciplinar Recebida!',
            mensagem: msgNotifAdv,
            tag: 'advertencia_' + Date.now(),
            url: '/dashboard.html'
        });

        await registarLogAdmin(
            autor,
            'Advertência Disciplinar Aplicada',
            `Advertência aplicada ao operacional ${membro.nickname}. Motivo: "${motivoFinal}". Desconto: R$ ${valorDesconto.toLocaleString('pt-BR')}. Obs: "${obsFinal || 'Sem observações'}"`
        );

        io.emit('atualizar_carteira_membro', { nickname: membro.nickname });
        io.emit('atualizar_status_geral_tropa');

        res.json({
            success: true,
            message: `Advertência aplicada com sucesso a ${membro.nickname}!${valorDesconto > 0 ? ` Desconto de R$ ${valorDesconto.toLocaleString('pt-BR')} debitado do saldo.` : ''}`,
            novoSaldo
        });
    } catch (e) {
        console.error("Erro ao aplicar advertência:", e);
        res.status(500).json({ success: false, message: 'Erro interno ao aplicar advertência: ' + e.message });
    }
});

app.get('/api/membro/carteira/:nickname', async (req, res) => {
    try {
        const { nickname } = req.params;
        const membro = await User.findOne(
            { nickname: new RegExp(`^${nickname}$`, 'i') },
            'carteiraSaldo ultimoCicloMissoes missoesConcluidasCiclo historicoMissoes'
        );

        if (!membro) {
            return res.json({ success: false, message: 'Membro não encontrado.' });
        }

        const cicloAtual = obterDataCicloBrasil();

        if (membro.ultimoCicloMissoes !== cicloAtual) {
            membro.missoesConcluidasCiclo = [];
            membro.ultimoCicloMissoes = cicloAtual;
            await membro.save();
        }

        const extrato = Array.isArray(membro.historicoMissoes) ? membro.historicoMissoes.slice(-15) : [];

        res.json({
            success: true,
            saldo: membro.carteiraSaldo !== undefined ? membro.carteiraSaldo : 0,
            missoes: membro.missoesConcluidasCiclo || [],
            extrato: extrato
        });
    } catch (error) {
        console.error("Erro ao carregar carteira:", error);
        res.status(500).json({ success: false, message: 'Erro ao carregar carteira.' });
    }
});

app.post('/api/membro/carteira/atualizar', async (req, res) => {
    try {
        const { nickname, saldoTotal, motivo, ciclo, comprovantePrint } = req.body;
        if (!nickname) return res.status(400).json({ success: false, message: 'Nickname obrigatório.' });

        const membro = await User.findOne(
            { nickname: new RegExp('^' + nickname.trim() + '$', 'i') },
            'carteiraSaldo ultimoCicloMissoes missoesConcluidasCiclo historicoMissoes'
        );
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        const saldoFinal = saldoTotal !== undefined ? Number(saldoTotal) : (membro.carteiraSaldo || 0);
        const cicloAtualBrasil = obterDataCicloBrasil();

        membro.carteiraSaldo = saldoFinal;
        membro.ultimoCicloMissoes = cicloAtualBrasil;

        if (!membro.missoesConcluidasCiclo) {
            membro.missoesConcluidasCiclo = [];
        }

        membro.missoesConcluidasCiclo.push({
            ciclo: ciclo || cicloAtualBrasil,
            concluida: true
        });

        if (comprovantePrint) {
            membro.historicoMissoes = membro.historicoMissoes || [];
            membro.historicoMissoes.push({
                data: new Date(),
                ciclo: ciclo || cicloAtualBrasil,
                motivo: motivo || 'Missão Diária',
                comprovante: comprovantePrint
            });
            // Mantém no máximo as últimas 30 missões no documento para controlar tamanho
            if (membro.historicoMissoes.length > 30) {
                membro.historicoMissoes = membro.historicoMissoes.slice(-30);
            }
        }

        await membro.save();

        await registarLogAdmin(
            nickname,
            'Missão Diária Concluída',
            `Completou missão no ciclo ${ciclo || cicloAtualBrasil}. Novo Saldo na Carteira: R$ ${saldoFinal.toLocaleString('pt-BR')}`
        );

        res.json({ success: true, message: 'Carteira atualizada com sucesso!', saldo: saldoFinal });
    } catch (e) {
        console.error("Erro ao atualizar carteira/missão:", e);
        res.status(500).json({ success: false, message: 'Erro ao atualizar carteira.' });
    }
});

app.get('/api/admin/membro/missoes/:id', async (req, res) => {
    try {
        const { id } = req.params;
        let query = { _id: id };
        if (!id.match(/^[0-9a-fA-F]{24}$/)) {
            query = { nickname: new RegExp('^' + decodeURIComponent(id) + '$', 'i') };
        }

        const membro = await User.findOne(query, 'nickname cargo historicoMissoes missoesDiarias carteiraSaldo').lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        let listaMissoes = membro.historicoMissoes || [];
        if (listaMissoes.length === 0 && membro.missoesDiarias) {
            membro.missoesDiarias.forEach(m => {
                if (m.fotoComprovante || m.comprovante) {
                    listaMissoes.push({
                        data: m.data || new Date(),
                        ciclo: 'Atual',
                        motivo: m.titulo || 'Missão Concluída',
                        comprovante: m.fotoComprovante || m.comprovante
                    });
                }
            });
        }

        res.json({
            success: true,
            nickname: membro.nickname,
            cargo: membro.cargo,
            saldo: membro.carteiraSaldo !== undefined ? membro.carteiraSaldo : 0,
            historicoMissoes: listaMissoes
        });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao carregar histórico de missões.' });
    }
});

app.get('/api/admin/membro/historico-completo/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const paramLimpo = decodeURIComponent(id || '').trim();

        let query = null;
        if (paramLimpo.match(/^[0-9a-fA-F]{24}$/)) {
            query = { _id: paramLimpo };
        } else if (paramLimpo) {
            query = { nickname: new RegExp('^' + escaparRegex(paramLimpo) + '$', 'i') };
        }

        if (!query) {
            return res.status(400).json({ success: false, message: 'Identificador de membro inválido.' });
        }

        const membro = await User.findOne(query, 'nickname cargo status historicoTurnos carteiraSaldo').lean();
        if (!membro) {
            return res.status(404).json({ success: false, message: 'Membro não encontrado na base de dados.' });
        }

        const resumoRank = await obterPosicaoEResumoRanking(membro.nickname);

        let dataCorteSemanaAdm = null;
        try {
            const configRanking = await ConfigSorteio.collection.findOne({ chave: 'config_ranking_semanal' });
            if (configRanking && configRanking.dataUltimoReset) {
                const ts = new Date(configRanking.dataUltimoReset).getTime();
                if (!isNaN(ts)) dataCorteSemanaAdm = ts;
            }
        } catch (eConf) {}

        let somaSegsSemanaAdm = 0;
        const turnosSanitizados = (membro.historicoTurnos || []).map((t, idx) => {
            const fimTurno = t.fimEm ? new Date(t.fimEm) : (t.data ? new Date(t.data) : new Date());
            const duracaoSegundos = (typeof t.segundosTotais === 'number' && !isNaN(t.segundosTotais) && t.segundosTotais > 0)
                ? t.segundosTotais
                : converterDuracaoParaSegundos(t.duracao);

            const tsTurno = (t.data ? new Date(t.data).getTime() : fimTurno.getTime());
            const pertenceSemana = !dataCorteSemanaAdm || (tsTurno > dataCorteSemanaAdm);
            const motivoStr = String(t.motivoEncerramento || '');
            const fotoStr = String(t.fotoComprovante || '');
            const ehManual = !!t.manual ||
                motivoStr.toLowerCase().includes('injeção') || motivoStr.toLowerCase().includes('injecao') || motivoStr.toLowerCase().includes('mestre') ||
                fotoStr.toLowerCase().includes('injeção') || fotoStr.toLowerCase().includes('injecao') || fotoStr.toLowerCase().includes('mestre');

            const ehValidoRanking = ehManual || turnoEstaNoHorarioPermitido(t);

            const anteriorSemanaSegs = somaSegsSemanaAdm;
            if (pertenceSemana && ehValidoRanking && duracaoSegundos > 0) {
                somaSegsSemanaAdm += duracaoSegundos;
            }
            const resultanteSemanaSegs = somaSegsSemanaAdm;

            let inicioTurno = null;
            if (t.inicioEm && !isNaN(new Date(t.inicioEm).getTime())) {
                inicioTurno = new Date(t.inicioEm);
            } else if (duracaoSegundos > 0 && !isNaN(fimTurno.getTime())) {
                inicioTurno = new Date(fimTurno.getTime() - (duracaoSegundos * 1000));
            } else {
                inicioTurno = fimTurno;
            }

            const intervaloMs = Math.max(0, fimTurno.getTime() - inicioTurno.getTime());
            const intervaloSegs = Math.floor(intervaloMs / 1000);
            const pausaSegs = Math.max(0, intervaloSegs - duracaoSegundos);

            return {
                _id: t._id ? String(t._id) : `t_${idx}_${Date.now()}`,
                data: t.data || fimTurno,
                inicioEm: inicioTurno,
                fimEm: fimTurno,
                duracao: t.duracao || converterSegundosParaDuracao(duracaoSegundos),
                segundosTotais: duracaoSegundos,
                horasSemanaAnterioresFormatado: converterSegundosParaDuracao(anteriorSemanaSegs),
                horasSemanaResultanteFormatado: converterSegundosParaDuracao(resultanteSemanaSegs),
                totalAcumuladoFormatado: converterSegundosParaDuracao(resultanteSemanaSegs),
                posicaoRanking: t.posicaoRanking || resumoRank.posicao,
                ajustePausaFormatado: t.ajustePausaFormatado || (pausaSegs > 30 ? converterSegundosParaDuracao(pausaSegs) : '00:00:00'),
                motivoEncerramento: t.motivoEncerramento || (ehManual ? 'Injeção Manual' : 'Concluído'),
                fotoComprovante: t.fotoComprovante || '',
                comprovantesVerificacao: Array.isArray(t.comprovantesVerificacao) ? t.comprovantesVerificacao : [],
                manual: ehManual
            };
        });

        res.json({
            success: true,
            nickname: membro.nickname || 'Operacional',
            cargo: membro.cargo || 'Privado',
            status: membro.status || 'Ativo',
            posicaoRanking: resumoRank.posicao,
            totalHorasRanking: resumoRank.totalFormatado,
            historicoTurnos: turnosSanitizados
        });
    } catch (e) {
        console.error(`[ERRO HISTÓRICO ADM] Falha ao carregar histórico do membro ID/Nick "${req.params.id}":`, e);
        res.status(500).json({
            success: false,
            message: 'Erro interno ao processar histórico completo: ' + (e.message || 'Falha no banco.')
        });
    }
});

app.get(['/api/membro/em-plantao', '/api/membro/em-plantao/:nickname'], async (req, res) => {
    try {
        let nickname = req.params.nickname || req.query.nickname;
        if (!nickname) {
            const membrosAtivos = await User.find(
                { $or: [{ emPlantao: true }, { estadoTurno: { $in: ['ativo', 'pausado'] } }] },
                'nickname cargo emPlantao estadoTurno inicioPlantao segundosAcumulados fotoComprovanteAtiva'
            ).lean();
            return res.json({
                success: true,
                emPlantao: membrosAtivos,
                emPlantaoLista: membrosAtivos
            });
        }

        const membro = await User.findOne(
            { nickname: new RegExp('^' + nickname + '$', 'i') },
            'emPlantao estadoTurno inicioPlantao segundosAcumulados fotoComprovanteAtiva'
        ).lean();
        if (!membro) {
            return res.json({ success: true, emPlantao: false, estadoTurno: 'parado', inicioPlantao: null, segundosAcumulados: 0 });
        }

        res.json({
            success: true,
            emPlantao: !!membro.emPlantao,
            estadoTurno: membro.estadoTurno || 'parado',
            inicioPlantao: membro.inicioPlantao || null,
            segundosAcumulados: membro.segundosAcumulados || 0,
            fotoComprovanteAtiva: membro.fotoComprovanteAtiva || ''
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro ao verificar status de plantão.' });
    }
});

app.get('/api/admin/logs', async (req, res) => {
    try {
        const logs = await LogAdmin.find().sort({ data: -1 }).limit(100).lean();
        res.json({ success: true, logs });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao carregar logs.' });
    }
});

app.get('/api/admin/membro/historico/:nickname', async (req, res) => {
    try {
        const nickname = req.params.nickname;
        let query = { nickname: new RegExp('^' + decodeURIComponent(nickname) + '$', 'i') };
        if (nickname.match(/^[0-9a-fA-F]{24}$/)) {
            query = { $or: [{ nickname: new RegExp('^' + nickname + '$', 'i') }, { _id: nickname }] };
        }

        let membro = await User.findOne(query, 'nickname cargo status historicoTurnos historicoPromocoes historicoSorteios caixaEntrada').lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        const ultimoTurno = membro.historicoTurnos && membro.historicoTurnos.length > 0 ? membro.historicoTurnos[membro.historicoTurnos.length - 1] : null;

        res.json({
            success: true,
            membro: {
                nickname: membro.nickname,
                cargo: membro.cargo || 'Privado',
                status: membro.status || 'Ativo',
                ultimoPlantao: ultimoTurno ? `${ultimoTurno.duracao} (${new Date(ultimoTurno.data).toLocaleDateString()})` : 'Nenhum plantão'
            },
            historicoTurnos: membro.historicoTurnos || [],
            historicoPromocoes: membro.historicoPromocoes || [],
            historicoSorteios: membro.historicoSorteios || [],
            caixaEntrada: membro.caixaEntrada || []
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro no servidor.' });
    }
});

app.get('/api/admin/membros', async (req, res) => {
  try {
    // Projeta turnos com slice reduzido e campos leves para evitar alocação de objetos pesados
    const membros = await User.find(
      {},
      {
        nickname: 1,
        cargo: 1,
        status: 1,
        emPlantao: 1,
        'historicoTurnos.duracao': 1,
        'historicoTurnos.data': 1
      }
    ).lean();

    const membrosFormatados = membros.map(m => {
      const turnosRaw = Array.isArray(m.historicoTurnos) ? m.historicoTurnos : [];
      const turnos = turnosRaw.slice(-25);
      const totalSegundosAcumulados = turnos.reduce((acc, t) => acc + converterDuracaoParaSegundos(t.duracao), 0);
      const totalHorasFormatado = converterSegundosParaDuracao(totalSegundosAcumulados);

      const ultimoTurno = turnos.length > 0 ? turnos[turnos.length - 1] : null;
      return {
        _id: m._id,
        nickname: m.nickname,
        cargo: m.cargo || 'Privado',
        status: m.status || 'ativo',
        emPlantao: !!m.emPlantao,
        ultimoPlantao: totalSegundosAcumulados > 0
          ? `Total: ${totalHorasFormatado} (${turnos.length} turnos)`
          : (ultimoTurno && ultimoTurno.data ? `${ultimoTurno.duracao || '00:00:00'} (${new Date(ultimoTurno.data).toLocaleDateString()})` : 'Nenhum plantão registado')
      };
    });
    res.json({ success: true, membros: membrosFormatados });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erro ao carregar efetivo.' });
  }
});

app.get('/api/admin/estatisticas', async (req, res) => {
    try {
        const [totalRegistados, ativos, pendentes, emPlantao] = await Promise.all([
            User.countDocuments(),
            User.countDocuments({ status: 'ativo' }),
            User.countDocuments({ status: 'pendente' }),
            User.countDocuments({ emPlantao: true })
        ]);

        res.json({
            success: true,
            estatisticas: { totalRegistados, ativos, pendentes, emPlantao }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro ao carregar estatísticas.' });
    }
});

app.put('/api/admin/membro/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { status, cargo, autor } = req.body;
        const membroAntigo = await User.findById(id, 'nickname cargo status').lean();
        if (!membroAntigo) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        if (cargo && (cargo === 'Coronel' || cargo === 'Coronel All')) {
            const autorLimpo = (autor || '').toLowerCase().trim();
            if (autorLimpo !== 'mestre') {
                return res.status(403).json({ success: false, message: 'Acesso negado. Apenas a conta Mestre pode promover para Coronel ou Coronel All.' });
            }
        }

        const updateData = {};
        if (status) updateData.status = status;
        if (cargo) updateData.cargo = cargo;

        const membro = await User.findByIdAndUpdate(id, { $set: updateData }, { returnDocument: 'after', select: 'nickname cargo status role' }).lean();
        const nomeAutor = autor || 'Comando';

        if (cargo && cargo !== membroAntigo.cargo) {
            const acaoStr = cargoAniPrecedencia(cargo, membroAntigo.cargo) ? 'Promoção de Cargo' : 'Alteração / Rebaixamento de Cargo';
            await User.updateOne({ _id: id }, { $push: { historicoPromocoes: { novoCargo: cargo, cargoAnterior: membroAntigo.cargo, data: new Date() } } });
            await registarLogAdmin(nomeAutor, acaoStr, `Membro ${membro.nickname} alterado de ${membroAntigo.cargo} para ${cargo} por ${nomeAutor}`);

            // Notificação individual exclusiva para o membro promovido/alterado
            await enviarNotificacaoMembro(membro._id, {
                titulo: `⭐ ${acaoStr}!`,
                mensagem: `O teu cargo foi atualizado de <b>${membroAntigo.cargo}</b> para <b>${cargo}</b> por ${nomeAutor}.`,
                tag: 'promocao_' + Date.now(),
                url: '/dashboard.html'
            });
        }

        if (status && status !== membroAntigo.status) {
            await registarLogAdmin(nomeAutor, 'Alteração de Status', `Membro ${membro.nickname} alterou status para ${status} por ${nomeAutor}`);
        }

        if (cargo) {
            io.emit('atualizar_cargo_usuario', { nickname: membro.nickname.toLowerCase(), novoCargo: cargo });
        }

        const payloadAtualizacaoMembro = {
            userId: membro._id,
            _id: membro._id,
            nickname: membro.nickname,
            cargo: membro.cargo,
            status: membro.status,
            role: membro.role || 'user'
        };

        io.emit('usuario:atualizado', payloadAtualizacaoMembro);
        io.emit('operacional:atualizado', payloadAtualizacaoMembro);
        io.emit('membro:promovido', payloadAtualizacaoMembro);
        io.emit('atualizar_status_geral_tropa');
        res.json({ success: true, message: 'Membro atualizado com sucesso!', membro });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro ao atualizar membro.' });
    }
});

app.put('/api/admin/membro/:id/senha', async (req, res) => {
    try {
        const { id } = req.params;
        const { novaSenha, autor, autorRole, autorCargo } = req.body || {};

        const senhaLimpa = typeof novaSenha === 'string' ? novaSenha.trim() : '';
        if (!senhaLimpa || senhaLimpa.length < 4) {
            return res.status(400).json({ success: false, message: 'A nova senha deve ter pelo menos 4 caracteres.' });
        }

        const autorLimpo = (autor || '').toString().trim();
        const autorLower = autorLimpo.toLowerCase();
        const roleLower = (autorRole || '').toString().toLowerCase().trim();
        const cargoLower = (autorCargo || '').toString().toLowerCase().trim();

        let autorizado = roleLower === 'admin' || autorLower === 'mestre' || cargoLower === 'general';

        if (!autorizado && autorLimpo) {
            const actorDoc = await User.findOne(
                { nickname: new RegExp('^' + autorLimpo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i') },
                'role cargo nickname'
            ).lean();
            if (actorDoc) {
                const docRole = (actorDoc.role || '').toLowerCase().trim();
                const docCargo = (actorDoc.cargo || '').toLowerCase().trim();
                const docNick = (actorDoc.nickname || '').toLowerCase().trim();
                if (docRole === 'admin' || docCargo === 'general' || docNick === 'mestre') {
                    autorizado = true;
                }
            }
        }

        if (!autorizado) {
            return res.status(403).json({ success: false, message: 'Acesso negado. Apenas ADM, Mestre ou General podem alterar senhas de membros.' });
        }

        const membro = await User.findById(id, '_id nickname password');
        if (!membro) {
            return res.status(404).json({ success: false, message: 'Membro n?o encontrado.' });
        }

        membro.password = senhaLimpa;
        await membro.save();

        const nomeAutor = autorLimpo || 'Comando';
        if (typeof registarLogAdmin === 'function') {
            await registarLogAdmin(nomeAutor, 'Redefini??o de Senha', `Senha do membro ${membro.nickname} redefinida por ${nomeAutor}`);
        }

        return res.json({
            success: true,
            message: `Senha de ${membro.nickname} alterada com sucesso!`
        });
    } catch (error) {
        console.error('Erro ao redefinir senha de membro:', error);
        return res.status(500).json({ success: false, message: 'Erro interno ao redefinir senha do membro.' });
    }
});

function cargoAniPrecedencia(novo, antigo) {
    const hierarquia = ['Privado', 'Soldado', 'Sargento', 'Tenente', 'Major', 'Coronel', 'Coronel All', 'General'];
    return hierarquia.indexOf(novo) > hierarquia.indexOf(antigo);
}

app.put('/api/admin/membro/forcar-fim-turno/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { autor } = req.body;
        const membro = await User.findById(id, 'nickname').lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        await User.updateOne(
            { _id: id },
            {
                $set: {
                    emPlantao: false,
                    estadoTurno: 'parado',
                    inicioPlantao: null,
                    segundosAcumulados: 0,
                    fotoComprovanteAtiva: ''
                }
            }
        );

        io.emit('operacional:turno_atualizado', {
            nickname: membro.nickname.toLowerCase(),
            estadoTurno: 'parado',
            emPlantao: false
        });
        io.emit('atualizar_estado_turno_usuario', { nickname: membro.nickname.toLowerCase() });
        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(autor || 'Comando', 'Fim de Turno Forçado', `Turno de ${membro.nickname} encerrado à força por ${autor || 'Comando'}.`);

        res.json({ success: true, message: `Turno de ${membro.nickname} encerrado à força com sucesso!` });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro ao forçar fim de turno.' });
    }
});

app.put('/api/admin/membro/resetar-turnos/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { autor } = req.body;
        const membro = await User.findByIdAndUpdate(id, { $set: { historicoTurnos: [] } }, { returnDocument: 'after', select: 'nickname' }).lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        io.emit('operacional:turno_atualizado', { nickname: membro.nickname.toLowerCase() });
        io.emit('recarregar_perfil_membro', { id: membro._id, nickname: membro.nickname });
        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(autor || 'Comando', 'Reset de Turnos', `Histórico de turnos de ${membro.nickname} foi limpo por ${autor || 'Comando'}.`);
        res.json({ success: true, message: 'Turnos resetados com sucesso!' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro ao resetar turnos.' });
    }
});

app.delete('/api/admin/membro/:id/turno/:turnoId', async (req, res) => {
    try {
        const { id, turnoId } = req.params;
        const { autor } = req.query;
        const membro = await User.findByIdAndUpdate(
            id,
            { $pull: { historicoTurnos: { _id: turnoId } } },
            { returnDocument: 'after', select: 'nickname' }
        ).lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        io.emit('operacional:turno_atualizado', { nickname: membro.nickname.toLowerCase() });
        io.emit('recarregar_perfil_membro', { id: membro._id, nickname: membro.nickname });
        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(autor || 'Comando', 'Exclusão de Turno Específico', `Um turno foi removido do histórico de ${membro.nickname} por ${autor || 'Comando'}.`);
        res.json({ success: true, message: 'Turno removido com sucesso!' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro ao remover turno.' });
    }
});

app.delete('/api/admin/membro/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { autor } = req.body;
        const membro = await User.findByIdAndDelete(id, { select: 'nickname' }).lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });
        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(autor || 'Comando', 'Demissão / Exclusão', `Membro ${membro.nickname} foi demitido/removido por ${autor || 'Comando'}.`);
        res.json({ success: true, message: 'Membro demitido/removido com sucesso!' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro ao remover membro.' });
    }
});

app.get('/api/admin/ranking/turnos', async (req, res) => {
    try {
        let dataCorte = null;
        try {
            const configRanking = await ConfigSorteio.collection.findOne({ chave: 'config_ranking_semanal' });
            if (configRanking && configRanking.dataUltimoReset) {
                const ts = new Date(configRanking.dataUltimoReset).getTime();
                if (!isNaN(ts)) dataCorte = ts;
            }
        } catch (eConfig) {
            console.warn("Aviso ao buscar data de reset do ranking:", eConfig.message);
        }

        // Projeção dos membros com histórico de turnos ou em plantão ativo no momento
        const membros = await User.find(
            { $or: [{ 'historicoTurnos.0': { $exists: true } }, { emPlantao: true }, { estadoTurno: { $in: ['ativo', 'pausado'] } }] },
            {
                nickname: 1,
                cargo: 1,
                emPlantao: 1,
                estadoTurno: 1,
                inicioPlantao: 1,
                segundosAcumulados: 1,
                'historicoTurnos._id': 1,
                'historicoTurnos.duracao': 1,
                'historicoTurnos.data': 1,
                'historicoTurnos.inicioEm': 1,
                'historicoTurnos.fimEm': 1,
                'historicoTurnos.manual': 1,
                'historicoTurnos.motivoEncerramento': 1,
                'historicoTurnos.segundosTotais': 1
            }
        ).lean();

        const ranking = [];
        for (let i = 0; i < membros.length; i++) {
            const m = membros[i];
            if (!m || !m.nickname) continue;

            let totalSegundos = 0;
            const turnosRaw = Array.isArray(m.historicoTurnos) ? m.historicoTurnos : [];
            const turnos = turnosRaw.slice(-40);
            const turnosProcessadosIds = new Set();

            for (let j = 0; j < turnos.length; j++) {
                const t = turnos[j];
                if (!t || typeof t !== 'object') continue;

                const idTurno = t._id ? String(t._id) : `${t.data || ''}_${t.duracao || ''}_${j}`;
                if (turnosProcessadosIds.has(idTurno)) {
                    continue;
                }
                turnosProcessadosIds.add(idTurno);

                let dataTurnoMs = 0;
                if (t.data) {
                    const parsedData = new Date(t.data).getTime();
                    if (!isNaN(parsedData)) dataTurnoMs = parsedData;
                }
                if (!dataTurnoMs && t.fimEm) {
                    const parsedFim = new Date(t.fimEm).getTime();
                    if (!isNaN(parsedFim)) dataTurnoMs = parsedFim;
                }
                if (!dataTurnoMs && t.inicioEm) {
                    const parsedInicio = new Date(t.inicioEm).getTime();
                    if (!isNaN(parsedInicio)) dataTurnoMs = parsedInicio;
                }

                if (dataCorte && dataTurnoMs > 0 && dataTurnoMs <= dataCorte) {
                    continue;
                }

                const motivoStr = String(t.motivoEncerramento || '').toLowerCase();
                const ehManualInjetado = t.manual === true ||
                    motivoStr.includes('injeção') || motivoStr.includes('injecao') || motivoStr.includes('mestre');

                // Injeções manuais ou ajustes do Mestre (General) entram sempre no ranking semanal, independentemente da janela 17h-02h
                if (ehManualInjetado || turnoEstaNoHorarioPermitido(t)) {
                    // O tempo de pausa NÃO entra no ranking: segundosTotais representa exclusivamente o tempo efetivo ativo descontadas as pausas
                    let segTurno = 0;
                    if (typeof t.segundosTotais === 'number' && !isNaN(t.segundosTotais) && t.segundosTotais > 0) {
                        segTurno = Math.floor(t.segundosTotais);
                    } else if (t.duracao) {
                        segTurno = converterDuracaoParaSegundos(t.duracao);
                    }

                    if (segTurno > 0) {
                        totalSegundos += segTurno;
                    }
                }
            }

            // Incorpora o turno ativo atual caso esteja em plantão dentro da janela regulamentar de Brasília
            if (m.estadoTurno === 'ativo' && m.inicioPlantao) {
                const agoraMs = Date.now();
                if (horaBrasiliaEstaNaJanelaTurno(new Date())) {
                    let segundosTurnoAtivo = Number(m.segundosAcumulados || 0);
                    const decorridoAtivo = calcularSegundosValidosNoHorario(m.inicioPlantao, agoraMs);
                    if (decorridoAtivo > 0) segundosTurnoAtivo += decorridoAtivo;
                    totalSegundos += segundosTurnoAtivo;
                }
            } else if (m.estadoTurno === 'pausado' && m.segundosAcumulados > 0) {
                if (horaBrasiliaEstaNaJanelaTurno(new Date())) {
                    totalSegundos += Number(m.segundosAcumulados || 0);
                }
            }

            if (totalSegundos > 0) {
                ranking.push({
                    nickname: String(m.nickname),
                    cargo: String(m.cargo || 'Privado'),
                    totalSegundos: totalSegundos,
                    totalFormatado: converterSegundosParaDuracao(totalSegundos)
                });
            }
        }

        // Ordena por maior tempo válido acumulado e limita aos líderes da tropa
        ranking.sort((a, b) => b.totalSegundos - a.totalSegundos);
        res.json({ success: true, ranking: ranking.slice(0, 10) });
    } catch (error) {
        console.error("[RANKING_500_DEBUG] Erro ao processar GET /api/admin/ranking/turnos:", error && error.message, error && error.stack);
        res.status(500).json({ success: false, message: 'Erro ao carregar ranking de turnos: ' + (error && error.message ? error.message : error) });
    }
});

app.put('/api/admin/ranking/resetar', async (req, res) => {
    try {
        const { adminNickname } = req.body;
        const dataAtualReset = new Date();

        await ConfigSorteio.collection.updateOne(
            { chave: 'config_ranking_semanal' },
            { $set: { chave: 'config_ranking_semanal', dataUltimoReset: dataAtualReset } },
            { upsert: true }
        );

        // Antes de resetar, identifica o Top 1, Top 2 e Top 3 e registra seus títulos no perfil
        try {
            const membrosTurnos = await User.find(
                { 'historicoTurnos.0': { $exists: true } },
                { nickname: 1, cargo: 1, 'historicoTurnos.duracao': 1, 'historicoTurnos.data': 1, 'historicoTurnos.manual': 1, 'historicoTurnos.segundosTotais': 1 }
            ).lean();

            const apuracao = [];
            for (const m of membrosTurnos) {
                let segs = 0;
                const turnos = Array.isArray(m.historicoTurnos) ? m.historicoTurnos.slice(-40) : [];
                for (const t of turnos) {
                    if (t.manual || turnoEstaNoHorarioPermitido(t)) {
                        segs += (t.segundosTotais || converterDuracaoParaSegundos(t.duracao));
                    }
                }
                if (segs > 0) apuracao.push({ id: m._id, nickname: m.nickname, cargo: m.cargo, segundos: segs });
            }

            apuracao.sort((a, b) => b.segundos - a.segundos);

            const top1 = apuracao[0];
            const top2 = apuracao[1];
            const top3 = apuracao[2];

            const dataCorteFormat = dataAtualReset.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

            if (top1) {
                await User.updateOne(
                    { _id: top1.id },
                    {
                        $inc: { 'titulosRanking.top1': 1 },
                        $push: { 'titulosRanking.conquistas': { titulo: '🥇 Campeão Semanal (Top 1)', data: dataAtualReset, ciclo: dataCorteFormat } }
                    }
                );
            }
            if (top2) {
                await User.updateOne(
                    { _id: top2.id },
                    {
                        $inc: { 'titulosRanking.top2': 1 },
                        $push: { 'titulosRanking.conquistas': { titulo: '🥈 Vice-Campeão (Top 2)', data: dataAtualReset, ciclo: dataCorteFormat } }
                    }
                );
            }
            if (top3) {
                await User.updateOne(
                    { _id: top3.id },
                    {
                        $inc: { 'titulosRanking.top3': 1 },
                        $push: { 'titulosRanking.conquistas': { titulo: '🥉 Bronze da Tropa (Top 3)', data: dataAtualReset, ciclo: dataCorteFormat } }
                    }
                );
            }
        } catch (errApuracao) {
            console.warn("Aviso ao apurar títulos do ranking:", errApuracao.message);
        }

        const notif = {
            titulo: '🔄 Ranking Semanal Resetado',
            mensagem: 'O comando consolidou os títulos do pódio (Top 1, 2 e 3) e iniciou um novo ciclo semanal no ranking. O seu histórico pessoal de horas continua guardado no perfil!',
            data: dataAtualReset
        };

        await User.updateMany({}, { $push: { caixaEntrada: notif } });
        io.emit('recarregar_perfil_membro', {});
        io.emit('ranking:atualizado');
        io.emit('atualizar_status_geral_tropa');

        await registarLogAdmin(adminNickname || 'Comando', 'Reset de Ranking', `Novo ciclo semanal iniciado por ${adminNickname || 'Comando'}.`);
        res.json({ success: true, message: 'Ranking semanal resetado com sucesso! O histórico dos membros foi preservado.' });
    } catch (e) {
        console.error("[RANKING_500_DEBUG] Erro ao processar PUT /api/admin/ranking/resetar:", e && e.message, e && e.stack);
        res.status(500).json({ success: false, message: 'Erro ao resetar ranking.' });
    }
});

app.post('/api/admin/notificar/ranking', async (req, res) => {
    try {
        const notif = {
            titulo: '📊 Posição do Ranking',
            mensagem: 'O comando atualizou as notificações relativas ao ranking semanal de horas.',
            data: new Date()
        };
        await User.updateMany({}, { $push: { caixaEntrada: notif } });
        res.json({ success: true, message: 'Notificações enviadas!' });
    } catch (e) {
        console.error("[RANKING_500_DEBUG] Erro ao processar POST /api/admin/notificar/ranking:", e && e.message, e && e.stack);
        res.status(500).json({ success: false, message: 'Erro ao enviar notificações.' });
    }
});

app.post('/api/admin/mestre/adicionar-tempo', async (req, res) => {
    try {
        const { adminNickname, targetNickname, horas, minutos, segundos, motivo } = req.body;

        if (!adminNickname || adminNickname.toLowerCase().trim() !== 'mestre') {
            return res.status(403).json({ success: false, message: 'Acesso negado. Apenas a conta Mestre pode injetar tempo.' });
        }
        if (!targetNickname) {
            return res.status(400).json({ success: false, message: 'Nickname do membro alvo é obrigatório.' });
        }

        const h = parseInt(horas, 10) || 0;
        const m = parseInt(minutos, 10) || 0;
        const s = parseInt(segundos, 10) || 0;
        const totalSegundos = (h * 3600) + (m * 60) + s;

        if (totalSegundos <= 0) {
            return res.status(400).json({ success: false, message: 'O tempo a adicionar deve ser superior a 0.' });
        }

        const duracaoFormatada = converterSegundosParaDuracao(totalSegundos);

        const agoraInjecao = new Date();
        const dataInicioEstimada = new Date(agoraInjecao.getTime() - (totalSegundos * 1000));
        const motivoDescricao = motivo ? String(motivo).trim() : 'Injeção Manual por Mestre';

        const resumoRank = await obterPosicaoEResumoRanking(targetNickname);

        const novoTurnoManual = {
            data: agoraInjecao,
            inicioEm: dataInicioEstimada,
            fimEm: agoraInjecao,
            duracao: duracaoFormatada,
            segundosTotais: totalSegundos,
            manual: true,
            posicaoRanking: resumoRank.posicao,
            totalAcumuladoFormatado: resumoRank.totalFormatado,
            motivoEncerramento: `Injeção Manual por Mestre: ${motivoDescricao}`,
            fotoComprovante: motivo ? `Injeção Manual por Mestre: ${motivoDescricao}` : 'Injeção Manual por Mestre',
            comprovantesVerificacao: []
        };

        const notif = {
            titulo: '⏱️ Tempo Adicionado Manualmente',
            mensagem: `O Comando (Mestre) adicionou ${duracaoFormatada} ao teu histórico. Motivo: ${motivo || 'Ajuste operacional'}.`,
            data: new Date()
        };

        // Adiciona apenas ao histórico sem alterar estadoTurno, inicioPlantao nem segundosAcumulados do plantão ativo
        const resultado = await User.updateOne(
            { nickname: new RegExp('^' + targetNickname.trim() + '$', 'i') },
            { $push: { historicoTurnos: novoTurnoManual, caixaEntrada: notif } }
        );

        if (resultado.matchedCount === 0) return res.status(404).json({ success: false, message: 'Membro alvo não encontrado.' });

        io.emit('operacional:turno_atualizado', { nickname: targetNickname.toLowerCase() });
        io.emit('recarregar_perfil_membro', { nickname: targetNickname });
        io.emit('ranking:atualizado');
        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(adminNickname, 'Injeção Manual de Tempo', `Adicionado ${duracaoFormatada} para ${targetNickname} por Mestre. Motivo: ${motivo}`);
        res.json({ success: true, message: `Adicionado com sucesso ${duracaoFormatada} para ${targetNickname}!` });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro interno ao adicionar tempo: ' + error.message });
    }
});

app.get('/api/membro/provas/status/:nickname', async (req, res) => {
    try {
        const membro = await User.findOne(
            { nickname: new RegExp('^' + req.params.nickname + '$', 'i') },
            'cargo cooldownProvaAte historicoTurnos.duracao historicoTurnos.data historicoTurnos.manual'
        ).lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        let horasRestantesCooldown = 0;
        let bloqueadoPorCooldown = false;
        if (membro.cooldownProvaAte) {
            const dataCooldown = new Date(membro.cooldownProvaAte);
            const agora = new Date();
            if (agora < dataCooldown) {
                bloqueadoPorCooldown = true;
                horasRestantesCooldown = Math.ceil((dataCooldown - agora) / (1000 * 60 * 60));
            }
        }

        const turnosValidos = (membro.historicoTurnos || []).filter(t => turnoEstaNoHorarioPermitido(t));
        const totalSegundos = turnosValidos.reduce((acc, t) => acc + converterDuracaoParaSegundos(t.duracao), 0);
        const totalHoras = Number((totalSegundos / 3600).toFixed(1));

        const configHoras = await obterConfigHorasProvas();
        const cargoAtual = normalizarCargoParaEscala(membro.cargo || 'Privado');
        const idxAtual = HIERARQUIA_OFICIAL.indexOf(cargoAtual);

        const etapasCatalogo = [
            { cargoAlvo: '3º Sargento', categoriaBase: 'Sargento', grau: '3º', hKey: '3º sargento', padrao: 8, dif: 'Grau 3º (Iniciante)', desc: 'Conduta disciplinar (Cap. 4), formação em 5 min (Cap. 5) e Códigos Q fundamentais (QSL, QAP, QTH, QTA).' },
            { cargoAlvo: '2º Sargento', categoriaBase: 'Sargento', grau: '2º', hKey: '2º sargento', padrao: 10, dif: 'Grau 2º (Operacional)', desc: 'Fiscalização de tropa, postura em rádio, aplicação de regras e condução de patrulhas.' },
            { cargoAlvo: '1º Sargento', categoriaBase: 'Sargento', grau: '1º', hKey: '1º sargento', padrao: 12, dif: 'Grau 1º (Veterano)', desc: 'Liderança direta de esquadra, disciplina avançada e preparação para oficialato.' },
            { cargoAlvo: '3º Tenente', categoriaBase: 'Tenente', grau: '3º', hKey: '3º tenente', padrao: 20, dif: 'Grau 3º (Oficialato)', desc: 'Comando de patrulhas mistas, hierarquia e fonia de rádio (Cap. 6) e regras de pacificação.' },
            { cargoAlvo: '2º Tenente', categoriaBase: 'Tenente', grau: '2º', hKey: '2º tenente', padrao: 25, dif: 'Grau 2º (Oficialato)', desc: 'Coordenação tática, cumprimento de 7h semanais e controle de ausências (Cap. 7).' },
            { cargoAlvo: '1º Tenente', categoriaBase: 'Tenente', grau: '1º', hKey: '1º tenente', padrao: 30, dif: 'Grau 1º (Oficialato)', desc: 'Supervisão de operações críticas, relatórios e comando intermediário.' },
            { cargoAlvo: '3º Major', categoriaBase: 'Major', grau: '3º', hKey: '3º major', padrao: 40, dif: 'Grau 3º (Estado-Maior)', desc: 'Gestão tática do efetivo, coordenação de C4/COPOM e sanções (Cap. 4).' },
            { cargoAlvo: '2º Major', categoriaBase: 'Major', grau: '2º', hKey: '2º major', padrao: 45, dif: 'Grau 2º (Estado-Maior)', desc: 'Estratégia territorial, contenção de crises e Códigos Q de comando geral.' },
            { cargoAlvo: '1º Major', categoriaBase: 'Major', grau: '1º', hKey: '1º major', padrao: 50, dif: 'Grau 1º (Estado-Maior)', desc: 'Comando operacional sênior, auditoria de efetivo e preparo para Coronel.' },
            { cargoAlvo: 'Coronel', categoriaBase: 'Coronel', grau: 'Supremo', hKey: 'coronel', padrao: 100, dif: 'Nível Máximo (100 Horas)', desc: 'Avaliação suprema do comando, autoridade disciplinar, limite de 8 líderes e plantões de 3h.' }
        ];

        const catalogoProvas = etapasCatalogo.map(et => {
            const horasExigidas = Number(configHoras[et.hKey] ?? configHoras[et.categoriaBase.toLowerCase()] ?? et.padrao);
            const idxAlvo = HIERARQUIA_OFICIAL.indexOf(et.cargoAlvo);
            const liberada = totalHoras >= horasExigidas && idxAtual >= (idxAlvo - 1);
            return {
                cargoAlvo: et.cargoAlvo,
                categoriaBase: et.categoriaBase,
                grau: et.grau,
                horasExigidas,
                dificuldade: et.dif,
                descricao: et.desc,
                liberada
            };
        });

        const proxima = catalogoProvas.find(p => p.liberada) || null;
        res.json({
            success: true,
            cargoAtual,
            totalHoras,
            bloqueadoPorCooldown,
            horasRestantes: horasRestantesCooldown,
            provaDisponivelPara: proxima ? proxima.cargoAlvo : null,
            catalogoProvas
        });
    } catch (e) {
        console.error("Erro ao consultar status de provas:", e);
        res.status(500).json({ success: false, message: 'Erro ao carregar provas.' });
    }
});

app.post('/api/membro/provas/submeter', async (req, res) => {
    try {
        const { nickname, cargoAlvo, respostas } = req.body;
        const membro = await User.findOne({ nickname: new RegExp('^' + nickname + '$', 'i') }, '_id cargo').lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        // Gabaritos oficiais com progressão exata de 3 a 4 perguntas por cargo:
        // Sargento: 7 perguntas | Tenente: 11 perguntas (+4) | Major: 14 perguntas (+3) | Coronel: 18 perguntas (+4, prova suprema entre 15 e 20)
        let gabarito = {};
        const alvoNorm = String(cargoAlvo || '').toLowerCase();
        if (alvoNorm.includes('tenente')) {
            gabarito = Object.assign({}, gabarito, { q8: 'a', q9: 'b', q10: 'a', q11: 'c' });
        } else if (alvoNorm.includes('major')) {
            gabarito = Object.assign({}, gabarito, { q8: 'a', q9: 'b', q10: 'a', q11: 'c', q12: 'a', q13: 'b', q14: 'a' });
        } else if (alvoNorm.includes('coronel')) {
            gabarito = Object.assign({}, gabarito, { q8: 'a', q9: 'b', q10: 'a', q11: 'c', q12: 'a', q13: 'b', q14: 'a', q15: 'a', q16: 'b', q17: 'a', q18: 'c' });
        }
        let totalPerguntas = Object.keys(gabarito).length;
        let acertos = 0;
        for (const [chave, respEsperada] of Object.entries(gabarito)) {
            if (respostas && String(respostas[chave]).toLowerCase() === respEsperada) {
                acertos++;
            }
        }

        const aprovado = totalPerguntas > 0 ? (acertos / totalPerguntas) >= 0.7 : false;

        if (aprovado) {
            await User.updateOne(
                { _id: membro._id },
                {
                    $set: { cargo: cargoAlvo, cooldownProvaAte: null },
                    $push: {
                        historicoPromocoes: { novoCargo: cargoAlvo, cargoAnterior: membro.cargo, data: new Date() }
                    }
                }
            );

            // Notificação individual exclusiva de aprovação no exame
            await enviarNotificacaoMembro(membro._id, {
                titulo: '🎉 Aprovado no Exame Oficial!',
                mensagem: `Parabéns! Foste aprovado no exame e promovido a <b>${cargoAlvo}</b>!`,
                tag: 'aprovado_prova_' + Date.now(),
                url: '/dashboard.html'
            });

            const payloadExame = {
                userId: membro._id,
                _id: membro._id,
                nickname: nickname,
                cargo: cargoAlvo,
                status: 'ativo'
            };
            io.emit('usuario:atualizado', payloadExame);
            io.emit('operacional:atualizado', payloadExame);
            io.emit('membro:promovido', payloadExame);
            io.emit('atualizar_status_geral_tropa');
            io.emit('atualizar_cargo_usuario', { nickname: nickname.toLowerCase(), novoCargo: cargoAlvo });
            await registarLogAdmin(nickname, 'Aprovação em Exame', `Membro aprovado em exame e promovido a ${cargoAlvo}.`);
            res.json({ success: true, aprovado: true, message: `Parabéns! Passaste na prova e foste promovido a ${cargoAlvo}!` });
        } else {
            const dataCooldown = new Date();
            dataCooldown.setHours(dataCooldown.getHours() + 24);
            await User.updateOne({ _id: membro._id }, { $set: { cooldownProvaAte: dataCooldown } });

            await enviarNotificacaoMembro(membro._id, {
                titulo: '📝 Resultado do Exame',
                mensagem: `Exame finalizado com ${acertos}/${totalPerguntas} acertos. Novo teste disponível em 24h.`,
                tag: 'resultado_prova_' + Date.now(),
                url: '/dashboard.html'
            });

            await registarLogAdmin(nickname, 'Reprovação em Exame', `Membro reprovado no exame para ${cargoAlvo}.`);
            res.json({ success: true, aprovado: false, message: `Infelizmente obtiviste ${acertos}/${totalPerguntas} acertos. Cooldown de 24h ativado.` });
        }
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro interno ao processar prova.' });
    }
});

async function obterConfigSorteio() {
    let config = await ConfigSorteio.collection.findOne({ chave: 'sorteio_ativo' });
    if (!config) {
        const novoConfig = {
            chave: 'sorteio_ativo',
            ganhadoresCiclo: [],
            dataUltimoReset: null,
            dataUltimoResetUmTurno: null,
            cicloReset: obterDataCicloBrasil()
        };
        await ConfigSorteio.collection.updateOne(
            { chave: 'sorteio_ativo' },
            { $set: novoConfig },
            { upsert: true }
        );
        return novoConfig;
    }
    return config;
}

app.get('/api/admin/sorteio/status', async (req, res) => {
    try {
        const config = await obterConfigSorteio();
        res.json({ success: true, agendamento: null, ganhadoresCiclo: config.ganhadoresCiclo || [] });
    } catch (e) {
        res.json({ success: true, agendamento: null, ganhadoresCiclo: [] });
    }
});

app.get('/api/admin/sorteio/elegiveis', async (req, res) => {
  try {
    const config = await obterConfigSorteio();
    const ganhadoresCiclo = config.ganhadoresCiclo || [];
    const cicloAtual = obterDataCicloBrasil();

    // Se o corte foi feito no mesmo ciclo operacional, respeita o timestamp do reset persistido
    let dataCorte = null;
    if (config.dataUltimoReset && config.cicloReset === cicloAtual) {
        dataCorte = new Date(config.dataUltimoReset).getTime();
    }

    const membros = await User.find(
        { 'historicoTurnos.0': { $exists: true } },
        {
            nickname: 1,
            cargo: 1,
            'historicoTurnos.duracao': 1,
            'historicoTurnos.data': 1,
            'historicoTurnos.manual': 1
        }
    ).lean();

    const elegiveis = membros.filter(m => {
      const nicknameLower = m.nickname.toLowerCase().trim();
      if (ganhadoresCiclo.includes(nicknameLower)) return false;

      let totalSegundos = 0;
      const turnosRaw = Array.isArray(m.historicoTurnos) ? m.historicoTurnos : [];
      const turnos = turnosRaw.slice(-25);
      for (let i = 0; i < turnos.length; i++) {
          const t = turnos[i];
          const tempoTurno = new Date(t.data).getTime();
          if (dataCorte && tempoTurno <= dataCorte) continue;
          if (turnoEstaNoHorarioPermitido(t) && turnoPertenceAoCicloAtual(t)) {
              totalSegundos += converterDuracaoParaSegundos(t.duracao);
          }
      }

      return totalSegundos >= 7200;
    });

    res.json({ success: true, elegiveis: elegiveis.map(m => ({ id: m._id, nickname: m.nickname, cargo: m.cargo || 'Privado' })) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erro ao carregar elegíveis.' });
  }
});

async function executarResetCiclo(req, res) {
    try {
        const { adminNickname } = req.body || {};
        const agora = new Date();
        const cicloAtual = obterDataCicloBrasil();

        await ConfigSorteio.collection.updateOne(
            { chave: 'sorteio_ativo' },
            {
                $set: {
                    chave: 'sorteio_ativo',
                    dataUltimoReset: agora,
                    cicloReset: cicloAtual
                }
            },
            { upsert: true }
        );

        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(adminNickname || 'Comando', 'Reset de Elegíveis (2h+)', `Lista de elegíveis resetada com persistência por ${adminNickname || 'Comando'}.`);
        res.json({ success: true, message: 'Elegíveis de 2h+ resetados com sucesso no banco de dados!' });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao resetar elegíveis: ' + e.message });
    }
}

app.post('/api/admin/sorteio/resetar-ciclo', async (req, res) => {
    try {
        const { adminNickname } = req.body || {};
        const agora = new Date();
        const cicloAtual = obterDataCicloBrasil();

        await ConfigSorteio.collection.updateOne(
            { chave: 'sorteio_ativo' },
            {
                $set: {
                    chave: 'sorteio_ativo',
                    ganhadoresCiclo: [],
                    dataUltimoReset: agora,
                    dataUltimoResetUmTurno: agora,
                    cicloReset: cicloAtual
                }
            },
            { upsert: true }
        );

        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(adminNickname || 'Comando', 'Reset Geral de Sorteio', `Ciclo e ganhadores zerados por ${adminNickname || 'Comando'}.`);
        res.json({ success: true, message: 'Ciclo completo de sorteio resetado com sucesso!' });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao resetar ciclo: ' + e.message });
    }
});

app.post('/api/admin/sorteio/resetar-elegiveis', executarResetCiclo);

app.post('/api/admin/sorteio/resetar-elegiveis-um-turno', async (req, res) => {
    try {
        const { adminNickname } = req.body || {};
        const agora = new Date();
        const cicloAtual = obterDataCicloBrasil();

        await ConfigSorteio.collection.updateOne(
            { chave: 'sorteio_ativo' },
            {
                $set: {
                    dataUltimoResetUmTurno: agora,
                    cicloResetUmTurno: cicloAtual
                }
            },
            { upsert: true }
        );

        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(adminNickname || 'Comando', 'Reset de Elegíveis (1 Turno)', `Lista de elegíveis de 1 turno resetada no banco por ${adminNickname || 'Comando'}.`);
        res.json({ success: true, message: 'Elegíveis de 1 turno resetados com sucesso no banco de dados!' });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao resetar elegíveis de 1 turno: ' + e.message });
    }
});

app.post('/api/admin/sorteio/realizar', async (req, res) => {
  try {
    const { premios, adminNickname } = req.body;
    const config = await obterConfigSorteio();
    const ganhadoresCiclo = config.ganhadoresCiclo || [];
    const dataCorte = config.dataUltimoReset ? new Date(config.dataUltimoReset).getTime() : null;

    const membros = await User.find(
        { 'historicoTurnos.0': { $exists: true } },
        {
            nickname: 1,
            cargo: 1,
            'historicoTurnos.duracao': 1,
            'historicoTurnos.data': 1,
            'historicoTurnos.manual': 1
        }
    ).lean();

    const elegiveis = membros.filter(m => {
      const nicknameLower = m.nickname.toLowerCase().trim();
      if (ganhadoresCiclo.includes(nicknameLower)) return false;

      let totalSegundos = 0;
      const turnosRaw = Array.isArray(m.historicoTurnos) ? m.historicoTurnos : [];
      const turnos = turnosRaw.slice(-25);
      for (let i = 0; i < turnos.length; i++) {
          const t = turnos[i];
          if (dataCorte && new Date(t.data).getTime() <= dataCorte) continue;
          if (turnoEstaNoHorarioPermitido(t) && turnoPertenceAoCicloAtual(t)) {
              totalSegundos += converterDuracaoParaSegundos(t.duracao);
          }
      }

      return totalSegundos >= 7200;
    });

    if (elegiveis.length === 0) {
        return res.json({ success: false, message: 'Não há elegíveis disponíveis no momento.' });
    }

    const premiosLista = premios ? premios.split(',').map(p => p.trim()).filter(Boolean) : ['Prêmio Oficial'];
    const premioSorteado = premiosLista[0] || 'Prêmio Oficial';

    const indiceVencedor = Math.floor(Math.random() * elegiveis.length);
    const vencedor = elegiveis[indiceVencedor];
    const vencedorLower = vencedor.nickname.toLowerCase().trim();

    await ConfigSorteio.collection.updateOne(
        { chave: 'sorteio_ativo' },
        { $addToSet: { ganhadoresCiclo: vencedorLower } },
        { upsert: true }
    );

    const participantesNomes = elegiveis.map(e => e.nickname);

    // Se o prêmio for monetário (ex: R$ 50.000), credita na carteira digital do ganhador
    const matchValorPremio = String(premioSorteado).replace(/\./g, '').match(/R?\$?\s*(\d+)/i);
    let valorMonetarioAdicionado = 0;
    if (matchValorPremio && matchValorPremio[1]) {
        valorMonetarioAdicionado = parseInt(matchValorPremio[1], 10) || 0;
    }

    const updateGanhador = {
        $push: {
            historicoSorteios: { premio: premioSorteado, data: new Date() },
            caixaEntrada: {
                titulo: '🏆 Vencedor da Roleta Oficial!',
                mensagem: `Parabéns! Foste sorteado na roleta oficial de 2h e ganhaste: <b>${premioSorteado}</b>!`,
                data: new Date()
            }
        }
    };

    if (valorMonetarioAdicionado > 0) {
        updateGanhador.$inc = { carteiraSaldo: valorMonetarioAdicionado };
    }

    await User.updateOne({ _id: vencedor._id }, updateGanhador);

    // Dispara Web Push limpo e exclusivo para o vencedor se possuir subscription ativa
    try {
        const ganhadorComPush = await User.findById(vencedor._id, 'pushSubscription').lean();
        if (ganhadorComPush && ganhadorComPush.pushSubscription && ganhadorComPush.pushSubscription.endpoint) {
            const pushPayload = JSON.stringify({
                id: 'sorteio_vencedor_' + Date.now(),
                tag: 'sorteio_vencedor',
                title: '🏆 PARABÉNS! VOCÊ FOI SORTEADO!',
                body: `Você venceu a roleta oficial e ganhou: ${premioSorteado}!`,
                url: '/dashboard.html'
            });
            webpush.sendNotification(ganhadorComPush.pushSubscription, pushPayload).catch(async (err) => {
                if (err.statusCode === 410 || err.statusCode === 404) {
                    await User.updateOne({ _id: vencedor._id }, { $unset: { pushSubscription: 1 } });
                }
            });
        }
    } catch (ePush) {
        console.warn("Aviso ao enviar push ao ganhador:", ePush.message);
    }

    io.emit('girar_roleta_ao_vivo', {
        participantes: participantesNomes,
        vencedor: vencedor.nickname,
        cargoVencedor: vencedor.cargo || 'Privado',
        indiceVencedor: indiceVencedor,
        premio: premioSorteado
    });

    io.emit('vencedor_sorteio_notificacao', {
        nickname: vencedor.nickname,
        premio: premioSorteado,
        modalidade: 'Roleta Oficial (2h+)'
    });
    io.emit('atualizar_status_geral_tropa');

    await registarLogAdmin(adminNickname || 'Comando', 'Giro da Roleta Oficial', `Vencedor: ${vencedor.nickname} | Prêmio: ${premioSorteado} (Realizado por ${adminNickname || 'Comando'})`);

    res.json({
        success: true,
        ganhadores: [{ nickname: vencedor.nickname, cargo: vencedor.cargo, premio: premioSorteado }]
    });
  } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao realizar sorteio na roleta: ' + e.message });
  }
});

app.get('/api/admin/sorteio/elegiveis-um-turno', async (req, res) => {
  try {
    const config = await obterConfigSorteio();
    const ganhadoresCiclo = config.ganhadoresCiclo || [];
    const cicloAtual = obterDataCicloBrasil();

    let dataCorte = null;
    if (config.dataUltimoResetUmTurno && config.cicloResetUmTurno === cicloAtual) {
        dataCorte = new Date(config.dataUltimoResetUmTurno).getTime();
    }

    const membros = await User.find(
        { 'historicoTurnos.0': { $exists: true } },
        {
            nickname: 1,
            cargo: 1,
            'historicoTurnos.data': 1,
            'historicoTurnos.manual': 1
        }
    ).lean();

    const elegiveis = membros.filter(m => {
      const nicknameLower = m.nickname.toLowerCase().trim();
      if (ganhadoresCiclo.includes(nicknameLower)) return false;

      const turnosRaw = Array.isArray(m.historicoTurnos) ? m.historicoTurnos : [];
      const turnos = turnosRaw.slice(-20);

      return turnos.some(t => {
          const tempoTurno = new Date(t.data).getTime();
          if (dataCorte && tempoTurno <= dataCorte) return false;
          return turnoPertenceAoCicloAtual(t);
      });
    });

    res.json({ success: true, elegiveis: elegiveis.map(m => ({ id: m._id, nickname: m.nickname, cargo: m.cargo || 'Privado' })) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erro ao carregar elegíveis de 1 turno.' });
  }
});

app.post('/api/admin/sorteio/realizar-um-turno', async (req, res) => {
  try {
    const { premios, adminNickname } = req.body;
    const config = await obterConfigSorteio();
    const ganhadoresCiclo = config.ganhadoresCiclo || [];

    const membros = await User.find(
        { 'historicoTurnos.0': { $exists: true } },
        {
            nickname: 1,
            cargo: 1,
            'historicoTurnos.data': 1,
            'historicoTurnos.manual': 1
        }
    ).lean();

    const elegiveis = membros.filter(m => {
      const nicknameLower = m.nickname.toLowerCase().trim();
      if (ganhadoresCiclo.includes(nicknameLower)) return false;

      const turnosRaw = Array.isArray(m.historicoTurnos) ? m.historicoTurnos : [];
      const turnos = turnosRaw.slice(-20);

      return turnos.some(t => turnoPertenceAoCicloAtual(t));
    });

    if (elegiveis.length === 0) {
        return res.json({ success: false, message: 'Não há operacionais elegíveis (com turnos hoje e que ainda não ganharam) disponíveis no momento.' });
    }

    const premiosLista = premios ? premios.split(',').map(p => p.trim()).filter(Boolean) : ['Prêmio Oficial'];
    const premioSorteado = premiosLista[0] || 'Prêmio Oficial';

    const indiceVencedor = Math.floor(Math.random() * elegiveis.length);
    const vencedor = elegiveis[indiceVencedor];
    const vencedorLower = vencedor.nickname.toLowerCase().trim();

    await ConfigSorteio.collection.updateOne(
        { chave: 'sorteio_ativo' },
        { $addToSet: { ganhadoresCiclo: vencedorLower } },
        { upsert: true }
    );

    // Se o prêmio for monetário, credita na carteira digital do ganhador
    const matchValorPremio1T = String(premioSorteado).replace(/\./g, '').match(/R?\$?\s*(\d+)/i);
    let valorMonetario1T = 0;
    if (matchValorPremio1T && matchValorPremio1T[1]) {
        valorMonetario1T = parseInt(matchValorPremio1T[1], 10) || 0;
    }

    const updateGanhador1T = {
        $push: {
            historicoSorteios: { premio: premioSorteado, data: new Date() },
            caixaEntrada: {
                titulo: '🏆 Vencedor da Roleta (1 Turno Hoje)!',
                mensagem: `Parabéns! Foste sorteado na roleta diária de 1 turno e ganhaste: <b>${premioSorteado}</b>!`,
                data: new Date()
            }
        }
    };

    if (valorMonetario1T > 0) {
        updateGanhador1T.$inc = { carteiraSaldo: valorMonetario1T };
    }

    await User.updateOne({ _id: vencedor._id }, updateGanhador1T);

    // Envia Web Push para o vencedor se ativo
    try {
        const ganhadorComPush = await User.findById(vencedor._id, 'pushSubscription').lean();
        if (ganhadorComPush && ganhadorComPush.pushSubscription && ganhadorComPush.pushSubscription.endpoint) {
            const pushPayload = JSON.stringify({
                id: 'sorteio_1turno_' + Date.now(),
                tag: 'sorteio_vencedor',
                title: '🏆 PARABÉNS! VOCÊ FOI SORTEADO!',
                body: `Você venceu o sorteio diário de 1 turno e ganhou: ${premioSorteado}!`,
                url: '/dashboard.html'
            });
            webpush.sendNotification(ganhadorComPush.pushSubscription, pushPayload).catch(async (err) => {
                if (err.statusCode === 410 || err.statusCode === 404) {
                    await User.updateOne({ _id: vencedor._id }, { $unset: { pushSubscription: 1 } });
                }
            });
        }
    } catch (ePush) {
        console.warn("Aviso ao enviar push ao ganhador de 1 turno:", ePush.message);
    }

    io.emit('vencedor_sorteio_notificacao', {
        nickname: vencedor.nickname,
        premio: premioSorteado,
        modalidade: 'Sorteio de 1 Turno'
    });
    io.emit('atualizar_status_geral_tropa');

    await registarLogAdmin(adminNickname || 'Comando', 'Giro Roleta 1 Turno Hoje', `Vencedor: ${vencedor.nickname} | Prêmio: ${premioSorteado} (Realizado por ${adminNickname || 'Comando'})`);

    res.json({
        success: true,
        ganhadores: [{ nickname: vencedor.nickname, cargo: vencedor.cargo, premio: premioSorteado }]
    });
  } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao realizar sorteio: ' + e.message });
  }
});

const usuariosOnline = {};
io.on('connection', (socket) => {
  socket.on('entrar_sala', (data) => {
    let salaId = typeof data === 'string' ? data : (data.salaId || 'sala_geral_salazar');
    let nickname = typeof data === 'string' ? 'Operacional' : (data.nickname || 'Operacional');
    let cargo = typeof data === 'string' ? 'Privado' : (data.cargo || 'Privado');

    socket.join(salaId);
    usuariosOnline[socket.id] = { nickname, cargo, salaId };
    atualizarEstadoOperacional(salaId);
  });

  socket.on('chat_mensagem', (data) => { io.to(data.salaId).emit('receber_mensagem', data); });

  socket.on('entrar_canal_voz', (data) => {
    let salaVozId = (data && data.salaId) ? data.salaId : 'sala_geral_salazar';
    socket.join(salaVozId);
    socket.nicknameVoz = (data && data.nickname) ? data.nickname : 'Operacional';
    socket.cargoVoz = (data && data.cargo) ? data.cargo : 'Privado';
    socket.salaVozId = salaVozId;

    const lista = obterUtilizadoresVoz(salaVozId);
    io.emit('utilizadores_no_voz', { salaId: salaVozId, usuarios: lista });
  });

  socket.on('obter_participantes_voz', (data) => {
    let salaVozId = (data && data.salaId) ? data.salaId : 'sala_geral_salazar';
    socket.emit('utilizadores_no_voz', { salaId: salaVozId, usuarios: obterUtilizadoresVoz(salaVozId) });
  });

  socket.on('sinal_WebRTC', (data) => {
    if (data && data.to) {
      io.to(data.to).emit('sinal_WebRTC', { from: socket.id, signal: data.signal });
    }
  });

  socket.on('admin_mutar_membro', ({ targetSocketId, mutado }) => {
    io.to(targetSocketId).emit('forcar_mute_servidor', { mutado });
  });

  socket.on('sair_canal_voz', () => {
    if (socket.salaVozId) {
      const sala = socket.salaVozId;
      socket.leave(sala);
      socket.salaVozId = null;
      socket.nicknameVoz = null;
      socket.cargoVoz = null;
      io.emit('utilizadores_no_voz', { salaId: sala, usuarios: obterUtilizadoresVoz(sala) });
    }
  });

  socket.on('disconnect', () => {
    const user = usuariosOnline[socket.id];
    if (user) {
      delete usuariosOnline[socket.id];
      atualizarEstadoOperacional(user.salaId);
    }

    if (socket.salaVozId) {
      const sala = socket.salaVozId;
      socket.leave(sala);
      socket.salaVozId = null;
      socket.nicknameVoz = null;
      socket.cargoVoz = null;
      io.emit('utilizadores_no_voz', { salaId: sala, usuarios: obterUtilizadoresVoz(sala) });
    }
  });
});

function obterUtilizadoresVoz(salaVozId) {
  const socketsNaSala = io.sockets.adapter.rooms.get(salaVozId);
  if (!socketsNaSala) return [];

  const lista = [];
  for (const socketId of socketsNaSala) {
      const s = io.sockets.sockets.get(socketId);
      if (s && s.nicknameVoz) {
          lista.push({ id: s.id, nickname: s.nicknameVoz, cargo: s.cargoVoz || 'Privado' });
      }
  }
  return lista;
}

// Endpoint para consulta imediata de quem está no canal de voz sem depender de eventos passados
app.get('/api/voz/participantes/:salaId', (req, res) => {
  const salaId = req.params.salaId || 'sala_geral_salazar';
  res.json({ success: true, salaId, usuarios: obterUtilizadoresVoz(salaId) });
});

async function atualizarEstadoOperacional(salaId) {
  const conexõesNaSala = Object.values(usuariosOnline).filter(u => u.salaId === salaId);
  const unicosMap = {};
  conexõesNaSala.forEach(u => { unicosMap[u.nickname] = u; });
  const listaFormatada = Object.values(unicosMap);
  io.to(salaId).emit('atualizar_usuarios_online', listaFormatada);
  io.emit('atualizar_status_adm', listaFormatada);
}

const PORT = process.env.PORT || 10000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor rodando na porta ${PORT} 🚀`);
});
            '_id nickname emPlantao estadoTurno inicioPlantao segundosAcumulados comprovantesTurnoAtivo'

        if (!membro || (!membro.emPlantao && membro.estadoTurno === 'parado')) {
            return res.status(400).json({ success: false, message: 'Nenhum plantão ativo encontrado para validar.' });
        }

        const agoraMs = Date.now();
        let segundosAtivosReais = Number(membro.segundosAcumulados || 0);
        if (membro.estadoTurno === 'ativo' && membro.inicioPlantao) {
            const decorrido = calcularSegundosValidosNoHorario(membro.inicioPlantao, agoraMs);
            if (decorrido > 0) segundosAtivosReais += decorrido;
        }

        const cicloHora = obterCicloHoraAtual(segundosAtivosReais);
        if (jaConfirmouCicloHora(membro, cicloHora)) {
            return res.json({
                success: true,
                jaConfirmado: true,
                cicloHora,
                message: `Verificação do ciclo de ${cicloHora}h já confirmada anteriormente.`,
                segundosAcumulados: segundosAtivosReais
            });
        }

        const comprovanteItem = {
            data: new Date(agoraMs),
            tipo: `Verificação 1 Hora - Ciclo ${cicloHora}h Autorizado`,
            foto: (comprovante && String(comprovante).length < 250000) ? comprovante : 'Verificação confirmada pelo operacional'
        };

        const atualizacaoSet = {
            comprovantesTurnoAtivo: comprovanteItem
        };
        if (membro.estadoTurno === 'pausado') {
            atualizacaoSet.estadoTurno = 'ativo';
            atualizacaoSet.inicioPlantao = new Date(agoraMs);
            atualizacaoSet.segundosAcumulados = segundosAtivosReais;
        }

        await User.updateOne(
            { _id: membro._id },
            {
                $push: {
                    comprovantesTurnoAtivo: {
                        $each: [comprovanteItem],
                        $slice: -12
                    }
                },
                ...(membro.estadoTurno === 'pausado' ? { $set: { estadoTurno: 'ativo', inicioPlantao: new Date(agoraMs), segundosAcumulados: segundosAtivosReais } } : {})
            }
        );

        const tsRef = membro.inicioPlantao ? new Date(membro.inicioPlantao).getTime() : agoraMs;
        avisosPrevios1hDisparados.delete(`${String(membro._id)}_${tsRef}_aviso_${cicloHora}h`);
        verificacoesSolicitadas1h.delete(`${String(membro._id)}_${tsRef}_verif_${cicloHora}h`);

        await registarLogAdmin(
            membro.nickname,
            'Verificação de 1h Concluída',
            `Operacional ${membro.nickname} confirmou o ciclo de ${cicloHora}h às ${converterSegundosParaDuracao(segundosAtivosReais)}.`
        );

        io.emit('atualizar_estado_turno_usuario', {
            nickname: membro.nickname.toLowerCase().trim(),
            verificacao1hConcluida: true,
            verificacao3hConcluida: true,
            estadoTurno: 'ativo'
        });
        io.emit('atualizar_status_geral_tropa');

        res.json({
            success: true,
            cicloHora,
            message: `Verificação do ciclo de ${cicloHora}h confirmada com sucesso! Turno ativo normalmente.`,
            segundosAcumulados: segundosAtivosReais
        });
    } catch (e) {
        console.error("Erro na verificação de 1 hora para prosseguir:", e);
        res.status(500).json({ success: false, message: 'Erro ao validar continuidade do turno.' });
    } finally {
        if (chaveLock) _confirmacoesVerifEmCurso.delete(chaveLock);
    }
});

// Endpoint mantido apenas para compatibilidade de rotas antigas
app.post('/api/membro/turno/verificacao-hora', (req, res) => {
    res.json({
        success: true,
        message: 'O turno utiliza apenas 1 print no check-in e 1 print no check-out.'
    });
});

// --- ROTA DE CHECK-OUT E REGISTO DE TURNO (INTEGRADA COM BATEPONTO) ---
app.post('/api/membro/turno', async (req, res) => {
    try {
        const { nickname, duracao, segundosTotais, fotoComprovante, comprovantesVerificacao } = req.body;
        if (!nickname) return res.status(400).json({ success: false, message: 'Nickname não fornecido.' });

        const membroDoc = await User.findOne(
            { nickname: new RegExp('^' + String(nickname).trim() + '$', 'i')},
            '_id nickname cargo emPlantao estadoTurno inicioPlantao segundosAcumulados fotoComprovanteAtiva comprovantesTurnoAtivo'
        );
        if (!membroDoc) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        // Trava estrita contra duplicidade: se o turno já foi encerrado e computado, rejeita nova inserção
        if (membroDoc.estadoTurno === 'parado' && !membroDoc.emPlantao) {
            return res.status(400).json({
                success: false,
                jaFinalizado: true,
                message: 'Este turno já foi finalizado e registrado no sistema anteriormente.'
            });
        }

        const agoraServidor = new Date();
        let dataInicioReal = null;

        if (membroDoc.inicioPlantao && !isNaN(new Date(membroDoc.inicioPlantao).getTime())) {
            dataInicioReal = new Date(membroDoc.inicioPlantao);
        } else if (req.body.inicioPlantao && !isNaN(new Date(req.body.inicioPlantao).getTime())) {
            dataInicioReal = new Date(req.body.inicioPlantao);
        }

        // Validação estrita: cálculo no servidor pela diferença real de timestamps em America/Sao_Paulo
        let segundosValidosServidor = Number(membroDoc.segundosAcumulados || 0);
        if (membroDoc.estadoTurno === 'ativo' && membroDoc.inicioPlantao) {
            const decorridoJanela = calcularSegundosValidosNoHorario(membroDoc.inicioPlantao, agoraServidor.getTime());
            if (decorridoJanela > 0) segundosValidosServidor += decorridoJanela;
        }

        let segundosCliente = parseInt(segundosTotais, 10) || 0;
        if (segundosCliente <= 0 && duracao) {
            segundosCliente = converterDuracaoParaSegundos(duracao);
        }

        // Blindagem contra manipulação ou horas infladas: prevalece a apuração estrita dos timestamps no servidor
        let segundosFinais = segundosValidosServidor;
        if (segundosCliente > 0 && segundosValidosServidor > 0) {
            // Permite no máximo pequena oscilação de 15 segundos decorrente de latência de rede
            segundosFinais = Math.min(segundosCliente, segundosValidosServidor + 15);
        } else if (segundosValidosServidor <= 0 && segundosCliente > 0) {
            segundosFinais = segundosCliente;
        }

        // REGRA DE CONGELAMENTO EM 3 HORAS (10.800 SEGUNDOS) ATÉ CONFIRMAÇÃO:
        // Se a verificação foi confirmada, conta todo o tempo ativo real sem teto de 3h.
        // Se não foi confirmada, trava rigorosamente em no máximo 10.800s (03:00:00).
        const LIMITE_3H_SEGUNDOS = 3 * 3600;
        const comprovantesRecebidos = Array.isArray(comprovantesVerificacao) ? comprovantesVerificacao : [];
        const comprovantesBanco = Array.isArray(membroDoc.comprovantesTurnoAtivo) ? membroDoc.comprovantesTurnoAtivo : [];
        const teveVerificacao3h = comprovantesRecebidos.some(c => String(c.tipo || '').includes('3 Horas')) ||
            comprovantesBanco.some(c => String(c.tipo || '').includes('3 Horas'));

        if (segundosFinais >= LIMITE_3H_SEGUNDOS && !teveVerificacao3h) {
            segundosFinais = LIMITE_3H_SEGUNDOS;
        }

        if (segundosFinais < 5) {
            segundosFinais = 5;
        }

        // Se dataInicioReal estiver ausente/inválida, for posterior ao fim ou o intervalo bruto for menor que o tempo homologado (ex.: pausa/retomada), alinha pelo tempo real executado
        const intervaloBrutoSegs = (dataInicioReal && !isNaN(dataInicioReal.getTime()))
            ? Math.floor((agoraServidor.getTime() - dataInicioReal.getTime()) / 1000)
            : 0;
        if (!dataInicioReal || isNaN(dataInicioReal.getTime()) || dataInicioReal.getTime() >= agoraServidor.getTime() || intervaloBrutoSegs < segundosFinais) {
            dataInicioReal = new Date(agoraServidor.getTime() - (segundosFinais * 1000));
        }

        const duracaoFormatada = converterSegundosParaDuracao(segundosFinais);
        const comprovanteFinal = (fotoComprovante && String(fotoComprovante).trim() !== '')
            ? fotoComprovante
            : (membroDoc.fotoComprovanteAtiva || 'Comprovante Padrão / Validado');

        const listaComprovantes = Array.isArray(comprovantesVerificacao) && comprovantesVerificacao.length > 0
            ? comprovantesVerificacao
            : (Array.isArray(membroDoc.comprovantesTurnoAtivo) ? membroDoc.comprovantesTurnoAtivo : []);

        // Calcula a posição no ranking e o total resultante após a homologação
        const resumoRank = await obterPosicaoEResumoRanking(nickname);

        const intervaloSegs = Math.max(0, Math.floor((agoraServidor.getTime() - dataInicioReal.getTime()) / 1000));
        const intervaloFormatado = converterSegundosParaDuracao(intervaloSegs);

        const diferencaPausaSegundos = Math.max(0, intervaloSegs - segundosFinais);
        const pausaTexto = diferencaPausaSegundos > 30 ? converterSegundosParaDuracao(diferencaPausaSegundos) : '00:00:00';

        const novoTurno = {
            data: agoraServidor,
            inicioEm: dataInicioReal,
            fimEm: agoraServidor,
            duracao: duracaoFormatada,
            segundosTotais: segundosFinais,
            posicaoRanking: resumoRank.posicao,
            totalAcumuladoFormatado: resumoRank.totalFormatado,
            ajustePausaFormatado: pausaTexto,
            motivoEncerramento: 'Check-out pelo Operacional',
            fotoComprovante: comprovanteFinal,
            comprovantesVerificacao: listaComprovantes
        };

        // 1. Atualiza no User com trava atômica de estado para impedir gravação duplicada
        try {
            const resUpdateUser = await User.updateOne(
                { _id: membroDoc._id, $or: [{ emPlantao: true }, { estadoTurno: { $in: ['ativo', 'pausado'] } }] },
                {
                    $push: {
                        historicoTurnos: {
                            $each: [novoTurno],
                            $slice: -60
                        }
                    },
                    $set: {
                        emPlantao: false,
                        estadoTurno: 'parado',
                        inicioPlantao: null,
                        segundosAcumulados: 0,
                        fotoComprovanteAtiva: '',
                        comprovantesTurnoAtivo: []
                    }
                }
            );

            if (resUpdateUser.matchedCount === 0) {
                return res.status(400).json({
                    success: false,
                    jaFinalizado: true,
                    message: 'O turno já havia sido encerrado e salvo no sistema.'
                });
            }
        } catch (errTurnoUser) {
            if (errTurnoUser.code === 10334 || String(errTurnoUser.message).includes('16793600') || String(errTurnoUser.message).includes('BSONObj size')) {
                await limparDocumentoUsuarioSobrecarga(membroDoc._id);
                const resRetry = await User.updateOne(
                    { _id: membroDoc._id, $or: [{ emPlantao: true }, { estadoTurno: { $in: ['ativo', 'pausado'] } }] },
                    {
                        $push: {
                            historicoTurnos: {
                                $each: [novoTurno],
                                $slice: -60
                            }
                        },
                        $set: {
                            emPlantao: false,
                            estadoTurno: 'parado',
                            inicioPlantao: null,
                            segundosAcumulados: 0,
                            fotoComprovanteAtiva: '',
                            comprovantesTurnoAtivo: []
                        }
                    }
                );
                if (resRetry.matchedCount === 0) {
                    return res.status(400).json({
                        success: false,
                        jaFinalizado: true,
                        message: 'O turno já havia sido encerrado e salvo no sistema.'
                    });
                }
            } else {
                throw errTurnoUser;
            }
        }

        // 2. Persiste e acumula no modelo BatePonto na etapa regulamentar
        const dataInicioRef = membroDoc.inicioPlantao ? new Date(membroDoc.inicioPlantao) : new Date();
        const etapaDeterminada = obterEtapaHorarioBrasilia(dataInicioRef) || obterEtapaHorarioBrasilia(new Date()) || 1;
        const dataCiclo = obterDataCicloBrasil(dataInicioRef.getTime());

        try {
            const pontoExistente = await BatePonto.findOne({ usuario: membroDoc._id, data: dataCiclo, etapa: etapaDeterminada });
            let segundosTotaisEtapa = segundosFinais;
            if (pontoExistente && pontoExistente.segundosTotais && !pontoExistente.emAndamento) {
                segundosTotaisEtapa += pontoExistente.segundosTotais;
            }
            const duracaoEtapaFormatada = converterSegundosParaDuracao(segundosTotaisEtapa);

            await BatePonto.findOneAndUpdate(
                { usuario: membroDoc._id, data: dataCiclo, etapa: etapaDeterminada },
                {
                    $set: {
                        nickname: membroDoc.nickname,
                        status: 'presente',
                        duracao: duracaoEtapaFormatada,
                        segundosTotais: segundosTotaisEtapa,
                        fotoComprovante: comprovanteFinal,
                        emAndamento: false,
                        dataRegistro: new Date()
                    }
                },
                { upsert: true, returnDocument: 'after' }
            );
        } catch (errBatePonto) {
            console.error("Aviso ao persistir no BatePonto:", errBatePonto.message);
        }

        const inicioBrtStr = dataInicioReal.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const fimBrtStr = agoraServidor.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', second: '2-digit' });

        io.emit('operacional:turno_atualizado', {
            nickname: String(nickname).toLowerCase().trim(),
            estadoTurno: 'parado',
            emPlantao: false,
            duracao: duracaoFormatada,
            segundosTotais: segundosFinais
        });
        io.emit('atualizar_estado_turno_usuario', { nickname: String(nickname).toLowerCase().trim(), estadoTurno: 'parado', emPlantao: false });
        io.emit('ranking:atualizado');
        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(
            membroDoc.nickname,
            'Registo de Turno',
            `Início: ${inicioBrtStr} | Fim: ${fimBrtStr} (Brasília) | Intervalo: ${intervaloFormatado} | Duração homologada: ${duracaoFormatada} | Verificações: ${listaComprovantes.length} | Etapa ${etapaDeterminada}`
        );

        res.json({
            success: true,
            message: 'Turno validado e registado com sucesso!',
            turno: novoTurno,
            etapa: etapaDeterminada
        });
    } catch (error) {
        console.error("Erro ao guardar turno:", error);
        res.status(500).json({ success: false, message: 'Erro ao guardar turno: ' + error.message });
    }
});

// --- ROTAS DE GESTÃO DE CARTEIRA E MISSÕES PELO ADMIN ---
// --- LISTA GERAL DE SALDOS E CARTEIRAS PARA O PAINEL ADM ---
app.get('/api/admin/carteiras', async (req, res) => {
    try {
        const membros = await User.find({}, 'nickname cargo status carteiraSaldo').lean();
        const lista = membros.map(m => ({
            _id: m._id,
            nickname: m.nickname,
            cargo: m.cargo || 'Privado',
            status: m.status || 'ativo',
            saldo: typeof m.carteiraSaldo === 'number' ? m.carteiraSaldo : 0
        }));

        // Ordena por maior saldo primeiro
        lista.sort((a, b) => b.saldo - a.saldo);

        const totalAcumuladoGeral = lista.reduce((acc, curr) => acc + curr.saldo, 0);

        res.json({
            success: true,
            totalAcumuladoGeral,
            totalMembros: lista.length,
            carteiras: lista
        });
    } catch (e) {
        console.error("Erro ao listar carteiras:", e);
        res.status(500).json({ success: false, message: 'Erro ao carregar lista de carteiras.' });
    }
});

app.get('/api/admin/membro/carteira/:id', async (req, res) => {
    try {
        const { id } = req.params;
        let query = { _id: id };
        if (!id.match(/^[0-9a-fA-F]{24}$/)) {
            query = { nickname: new RegExp('^' + decodeURIComponent(id) + '$', 'i') };
        }

        const membro = await User.findOne(query, 'nickname cargo carteiraSaldo historicoMissoes').lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        res.json({
            success: true,
            nickname: membro.nickname,
            cargo: membro.cargo || 'Privado',
            saldo: membro.carteiraSaldo !== undefined ? membro.carteiraSaldo : 0,
            historicoMissoes: membro.historicoMissoes || []
        });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao carregar carteira do membro.' });
    }
});

app.put('/api/admin/membro/carteira/resetar/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { adminNickname } = req.body;

        const membro = await User.findById(id, 'nickname carteiraSaldo').lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        const saldoPago = membro.carteiraSaldo || 0;

        await User.updateOne(
            { _id: id },
            { $set: { carteiraSaldo: 0 } }
        );

        // Notificação individual exclusiva de pagamento para o membro beneficiado
        await enviarNotificacaoMembro(membro._id, {
            titulo: '💰 Pagamento de Saldo Efetuado!',
            mensagem: `O Comando efetuou o pagamento do seu saldo acumulado de <b>R$ ${saldoPago.toLocaleString('pt-BR')}</b>. A carteira foi reiniciada para R$ 0,00.`,
            tag: 'pagamento_carteira_' + Date.now(),
            url: '/dashboard.html'
        });

        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(adminNickname || 'Comando', 'Pagamento de Carteira', `Efetuado pagamento de R$ ${saldoPago} para ${membro.nickname} e saldo zerado.`);

        res.json({ success: true, message: `Pagamento registado e carteira de ${membro.nickname} zerada com sucesso!` });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao processar pagamento.' });
    }
});

// --- ROTAS DE CONFIGURAÇÃO DE HORAS PARA PROVAS (SARGENTO, TENENTE, MAJOR) ---
async function obterConfigHorasProvas() {
    let config = await ConfigSorteio.collection.findOne({ chave: 'config_provas_horas' });
    if (!config) {
        return { sargento: 10, tenente: 30, major: 50, coronel: 100 };
    }
    return {
        sargento: typeof config.sargento === 'number' ? config.sargento : 10,
        tenente: typeof config.tenente === 'number' ? config.tenente : 30,
        major: typeof config.major === 'number' ? config.major : 50,
        coronel: typeof config.coronel === 'number' ? config.coronel : 100
    };
}

app.get('/api/admin/config/provas-horas', async (req, res) => {
    try {
        const horas = await obterConfigHorasProvas();
        res.json({ success: true, ...horas });
    } catch (e) {
        console.error("Erro ao buscar configuração de horas das provas:", e);
        res.json({ success: true, sargento: 10, tenente: 30, major: 50, coronel: 100 });
    }
});

app.post('/api/admin/config/provas-horas', async (req, res) => {
    try {
        const { adminNickname, sargento, tenente, major, coronel } = req.body;

        const valSarg = Math.max(1, parseInt(sargento, 10) || 10);
        const valTen = Math.max(1, parseInt(tenente, 10) || 30);
        const valMaj = Math.max(1, parseInt(major, 10) || 50);
        const valCor = Math.max(1, parseInt(coronel, 10) || 100);

        if (adminNickname) {
            const adminUser = await User.findOne({ nickname: new RegExp('^' + adminNickname + '$', 'i') }, 'role cargo').lean();
            const cargoAdmin = adminUser ? (adminUser.cargo || '') : '';
            const ehAdminValido = adminUser && (adminUser.role === 'admin' || cargoAdmin === 'General' || cargoAdmin === 'Coronel All');
            if (!ehAdminValido) {
                return res.status(403).json({ success: false, message: 'Acesso negado. Apenas o Comando Superior pode alterar as horas das provas.' });
            }
        }

        await ConfigSorteio.collection.updateOne(
            { chave: 'config_provas_horas' },
            {
                $set: {
                    chave: 'config_provas_horas',
                    sargento: valSarg,
                    tenente: valTen,
                    major: valMaj,
                    coronel: valCor,
                    atualizadoPor: adminNickname || 'Comando',
                    data: new Date()
                }
            },
            { upsert: true }
        );

        await registarLogAdmin(
            adminNickname || 'Comando',
            'Configurou Horas de Exame',
            `Horas exigidas: Sargento (${valSarg}h), Tenente (${valTen}h), Major (${valMaj}h), Coronel (${valCor}h)`
        );

        io.emit('atualizar_config_provas', { sargento: valSarg, tenente: valTen, major: valMaj, coronel: valCor });
        io.emit('atualizar_status_geral_tropa');

        res.json({
            success: true,
            message: 'Horas mínimas para exames salvas com sucesso!',
            horas: { sargento: valSarg, tenente: valTen, major: valMaj, coronel: valCor }
        });
    } catch (e) {
        console.error("Erro ao salvar horas das provas:", e);
        res.status(500).json({ success: false, message: 'Erro ao salvar horas de provas.' });
    }
});

// --- ROTAS DE CONFIGURAÇÃO DE PREMIAÇÃO DA TROPA (1º, 2º E 3º LUGAR) ---
app.get('/api/admin/config/premiacao-tropa', async (req, res) => {
    try {
        const config = await ConfigSorteio.collection.findOne({ chave: 'premiacao_tropa' });
        res.json({
            success: true,
            primeiro: config && typeof config.primeiro === 'number' ? config.primeiro : 25000,
            segundo: config && typeof config.segundo === 'number' ? config.segundo : 15000,
            terceiro: config && typeof config.terceiro === 'number' ? config.terceiro : 10000
        });
    } catch (e) {
        console.error("Erro ao carregar configuração de premiação da tropa:", e);
        res.json({ success: true, primeiro: 25000, segundo: 15000, terceiro: 10000 });
    }
});

app.post('/api/admin/config/premiacao-tropa', async (req, res) => {
    try {
        const { adminNickname, primeiro, segundo, terceiro } = req.body;

        const val1 = Math.max(0, parseInt(primeiro, 10) || 0);
        const val2 = Math.max(0, parseInt(segundo, 10) || 0);
        const val3 = Math.max(0, parseInt(terceiro, 10) || 0);

        if (adminNickname) {
            const adminUser = await User.findOne({ nickname: new RegExp('^' + adminNickname + '$', 'i') }, 'role cargo').lean();
            const cargoAdmin = adminUser ? (adminUser.cargo || '') : '';
            const ehAdminValido = adminUser && (adminUser.role === 'admin' || cargoAdmin === 'General' || cargoAdmin === 'Coronel All');
            if (!ehAdminValido) {
                return res.status(403).json({ success: false, message: 'Acesso negado. Apenas o Comando Superior pode alterar as premiações.' });
            }
        }

        await ConfigSorteio.collection.updateOne(
            { chave: 'premiacao_tropa' },
            {
                $set: {
                    chave: 'premiacao_tropa',
                    primeiro: val1,
                    segundo: val2,
                    terceiro: val3,
                    atualizadoPor: adminNickname || 'Comando',
                    data: new Date()
                }
            },
            { upsert: true }
        );

        await registarLogAdmin(
            adminNickname || 'Comando',
            'Configurou Premiação da Tropa',
            `Novas premiações: 1º R$ ${val1.toLocaleString('pt-BR')} | 2º R$ ${val2.toLocaleString('pt-BR')} | 3º R$ ${val3.toLocaleString('pt-BR')}`
        );

        io.emit('atualizar_premiacao_tropa', { primeiro: val1, segundo: val2, terceiro: val3 });
        io.emit('atualizar_status_geral_tropa');

        res.json({
            success: true,
            message: 'Premiações da tropa atualizadas com sucesso!',
            premios: { primeiro: val1, segundo: val2, terceiro: val3 }
        });
    } catch (e) {
        console.error("Erro ao salvar premiação da tropa:", e);
        res.status(500).json({ success: false, message: 'Erro ao salvar premiações da tropa.' });
    }
});

app.get('/api/admin/config/missao-valor', async (req, res) => {
    try {
        const config = await ConfigSorteio.collection.findOne({ chave: 'valor_missao_diaria' });
        res.json({ success: true, valor: config ? config.valor : 50000 });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao buscar configuração.' });
    }
});

app.post('/api/admin/config/missao-valor', async (req, res) => {
    try {
        const { adminNickname, novoValor } = req.body;
        const valorNumerico = Number(novoValor);

        if (isNaN(valorNumerico) || valorNumerico < 0) {
            return res.status(400).json({ success: false, message: 'Valor inválido.' });
        }

        await ConfigSorteio.collection.updateOne(
            { chave: 'valor_missao_diaria' },
            {
                $set: {
                    chave: 'valor_missao_diaria',
                    valor: valorNumerico,
                    atualizadoPor: adminNickname || 'Comando',
                    data: new Date()
                }
            },
            { upsert: true }
        );

        io.emit('atualizar_config_missoes', { valor: valorNumerico });
        io.emit('atualizar_status_geral_tropa');

        await registarLogAdmin(adminNickname || 'Comando', 'Atualizou Valor da Missão', `Novo valor configurado: R$ ${valorNumerico.toLocaleString('pt-BR')}`);
        res.json({ success: true, message: 'Valor das missões diárias atualizado com sucesso!' });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao salvar configuração.' });
    }
});

// --- ROTA DE BONIFICAÇÃO DE PLANTÃO NA CARTEIRA (INDIVIDUAL E COLETIVA) ---
app.post('/api/admin/carteira/bonificar', async (req, res) => {
    try {
        const { adminNickname, modo, targetNickname, valor, tipo, observacao } = req.body;
        const valorNumerico = Math.max(1, parseInt(valor, 10) || 0);

        if (valorNumerico <= 0) {
            return res.status(400).json({ success: false, message: 'Informe um valor válido maior que zero.' });
        }

        const categoriaTipo = tipo || 'Bônus de Plantão';
        const autor = adminNickname || 'Comando';
        const obsFinal = observacao ? String(observacao).trim() : '';
        const cicloAtual = obterDataCicloBrasil();

        if (modo === 'individual') {
            if (!targetNickname) {
                return res.status(400).json({ success: false, message: 'Selecione o operacional a bonificar.' });
            }

            const membro = await User.findOne(
                { nickname: new RegExp('^' + escaparRegex(String(targetNickname).trim()) + '$', 'i') },
                '_id nickname carteiraSaldo'
            );

            if (!membro) {
                return res.status(404).json({ success: false, message: 'Membro não encontrado.' });
            }

            const registroExtrato = {
                data: new Date(),
                ciclo: cicloAtual,
                motivo: `${categoriaTipo}: +R$ ${valorNumerico.toLocaleString('pt-BR')}${obsFinal ? ` • Observação: ${obsFinal}` : ''}`,
                tipo: categoriaTipo,
                valor: valorNumerico,
                autor: autor,
                comprovante: ''
            };

            await User.updateOne(
                { _id: membro._id },
                {
                    $inc: { carteiraSaldo: valorNumerico },
                    $push: {
                        historicoMissoes: {
                            $each: [registroExtrato],
                            $slice: -40
                        }
                    }
                }
            );

            const textoMsgBonus = `Você recebeu uma bonificação de <b>R$ ${valorNumerico.toLocaleString('pt-BR')}</b> na sua carteira digital!<br><br><b>Responsável:</b> ${autor}${obsFinal ? `<br><b>Observação:</b> ${obsFinal}` : ''}`;

            await enviarNotificacaoMembro(membro._id, {
                titulo: `💳 ${categoriaTipo}!`,
                mensagem: textoMsgBonus,
                tag: 'bonus_' + Date.now(),
                url: '/dashboard.html'
            });

            await registarLogAdmin(
                autor,
                `Bonificação Individual (${categoriaTipo})`,
                `Creditado R$ ${valorNumerico.toLocaleString('pt-BR')} para ${membro.nickname}. Obs: ${obsFinal || 'Sem observações'}`
            );

            io.emit('atualizar_carteira_membro', { nickname: membro.nickname });
            io.emit('atualizar_status_geral_tropa');

            return res.json({
                success: true,
                message: `Bonificação de R$ ${valorNumerico.toLocaleString('pt-BR')} creditada com sucesso para ${membro.nickname}!`,
                membrosContemplados: 1,
                totalDistribuido: valorNumerico
            });
        } else if (modo === 'coletivo') {
            // Bonifica TODOS que estiverem com plantão aberto no momento (emPlantao: true ou estadoTurno: 'ativo')
            const membrosEmPlantao = await User.find(
                { $or: [{ emPlantao: true }, { estadoTurno: 'ativo' }] },
                '_id nickname'
            ).lean();

            if (membrosEmPlantao.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Nenhum operacional está em plantão ativo no momento para receber a bonificação coletiva.'
                });
            }

            const ids = membrosEmPlantao.map(m => m._id);
            const registroExtratoColetivo = {
                data: new Date(),
                ciclo: cicloAtual,
                motivo: `${categoriaTipo} (Coletivo): +R$ ${valorNumerico.toLocaleString('pt-BR')}${obsFinal ? ` • Observação: ${obsFinal}` : ''}`,
                tipo: categoriaTipo,
                valor: valorNumerico,
                autor: autor,
                comprovante: ''
            };

            await User.updateMany(
                { _id: { $in: ids } },
                {
                    $inc: { carteiraSaldo: valorNumerico },
                    $push: {
                        historicoMissoes: {
                            $each: [registroExtratoColetivo],
                            $slice: -40
                        }
                    }
                }
            );

            // Notifica individualmente cada membro bonificado com formatação espaçada
            for (const m of membrosEmPlantao) {
                const msgColetiva = `O Comando creditou <b>R$ ${valorNumerico.toLocaleString('pt-BR')}</b> para todo o efetivo em plantão!<br><br><b>Responsável:</b> ${autor}${obsFinal ? `<br><b>Observação:</b> ${obsFinal}` : ''}`;
                await enviarNotificacaoMembro(m._id, {
                    titulo: `💳 ${categoriaTipo} (Coletivo)!`,
                    mensagem: msgColetiva,
                    tag: 'bonus_col_' + Date.now(),
                    url: '/dashboard.html'
                });
            }

            const totalDistribuido = valorNumerico * membrosEmPlantao.length;

            await registarLogAdmin(
                autor,
                `Bonificação Coletiva (${categoriaTipo})`,
                `Distribuído R$ ${valorNumerico.toLocaleString('pt-BR')} para ${membrosEmPlantao.length} membros em plantão (Total: R$ ${totalDistribuido.toLocaleString('pt-BR')}). Obs: ${obsFinal || 'Geral'}`
            );

            io.emit('atualizar_status_geral_tropa');

            return res.json({
                success: true,
                message: `Bonificação coletiva enviada com sucesso! ${membrosEmPlantao.length} membro(s) em plantão receberam R$ ${valorNumerico.toLocaleString('pt-BR')} cada (Total: R$ ${totalDistribuido.toLocaleString('pt-BR')}).`,
                membrosContemplados: membrosEmPlantao.length,
                totalDistribuido
            });
        } else {
            return res.status(400).json({ success: false, message: 'Modo de bonificação inválido. Escolha "individual" ou "coletivo".' });
        }
    } catch (e) {
        console.error("Erro na bonificação de plantão:", e);
        res.status(500).json({ success: false, message: 'Erro interno ao processar bonificação: ' + e.message });
    }
});

// --- ROTA DE APLICAÇÃO DE ADVERTÊNCIA PELO ADM COM DESCONTO DE SALDO OPCIONAL ---
app.post('/api/admin/membro/advertir', async (req, res) => {
    try {
        const { adminNickname, targetId, targetNickname, motivo, observacao, tipoDesconto, valorLivre } = req.body;
        const autor = adminNickname || 'Comando';

        let query = null;
        if (targetId && String(targetId).match(/^[0-9a-fA-F]{24}$/)) {
            query = { _id: targetId };
        } else if (targetNickname) {
            query = { nickname: new RegExp('^' + escaparRegex(String(targetNickname).trim()) + '$', 'i') };
        }

        if (!query) {
            return res.status(400).json({ success: false, message: 'Operacional alvo não informado.' });
        }

        const membro = await User.findOne(query, '_id nickname cargo carteiraSaldo');
        if (!membro) {
            return res.status(404).json({ success: false, message: 'Operacional não encontrado.' });
        }

        const motivoFinal = motivo ? String(motivo).trim() : 'Infração Disciplinar';
        const obsFinal = observacao ? String(observacao).trim() : '';

        // Calcula o desconto de saldo solicitado
        let valorDesconto = 0;
        if (tipoDesconto === '1000') valorDesconto = 1000;
        else if (tipoDesconto === '500') valorDesconto = 500;
        else if (tipoDesconto === 'livre') valorDesconto = Math.max(0, parseInt(valorLivre, 10) || 0);

        const saldoAtual = Number(membro.carteiraSaldo || 0);
        let novoSaldo = saldoAtual;

        const updateOps = {};
        const cicloAtual = obterDataCicloBrasil();

        if (valorDesconto > 0) {
            novoSaldo = saldoAtual - valorDesconto;
            updateOps.$inc = { carteiraSaldo: -valorDesconto };

            const registroDesconto = {
                data: new Date(),
                ciclo: cicloAtual,
                motivo: `⚠️ Multa por Advertência: -R$ ${valorDesconto.toLocaleString('pt-BR')} (${motivoFinal})${obsFinal ? ` • Observação: ${obsFinal}` : ''}`,
                tipo: 'Multa Disciplinar',
                valor: -valorDesconto,
                autor: autor,
                comprovante: ''
            };

            updateOps.$push = {
                historicoMissoes: {
                    $each: [registroDesconto],
                    $slice: -40
                }
            };
        }

        if (Object.keys(updateOps).length > 0) {
            await User.updateOne({ _id: membro._id }, updateOps);
        }

        const valorDescontoFormatado = valorDesconto > 0 ? ` Desconto no saldo: <b>-R$ ${valorDesconto.toLocaleString('pt-BR')}</b>.` : '';
        const msgNotifAdv = `Você recebeu uma <b>Advertência Disciplinar</b> da administração.<br><br><b>Motivo:</b> ${motivoFinal}${obsFinal ? `<br><b>Observação:</b> ${obsFinal}` : ''}<br><b>Responsável:</b> ${autor}.${valorDescontoFormatado}`;

        await enviarNotificacaoMembro(membro._id, {
            titulo: '⚠️ Advertência Disciplinar Recebida!',
            mensagem: msgNotifAdv,
            tag: 'advertencia_' + Date.now(),
            url: '/dashboard.html'
        });

        await registarLogAdmin(
            autor,
            'Advertência Disciplinar Aplicada',
            `Advertência aplicada ao operacional ${membro.nickname}. Motivo: "${motivoFinal}". Desconto: R$ ${valorDesconto.toLocaleString('pt-BR')}. Obs: "${obsFinal || 'Sem observações'}"`
        );

        io.emit('atualizar_carteira_membro', { nickname: membro.nickname });
        io.emit('atualizar_status_geral_tropa');

        res.json({
            success: true,
            message: `Advertência aplicada com sucesso a ${membro.nickname}!${valorDesconto > 0 ? ` Desconto de R$ ${valorDesconto.toLocaleString('pt-BR')} debitado do saldo.` : ''}`,
            novoSaldo
        });
    } catch (e) {
        console.error("Erro ao aplicar advertência:", e);
        res.status(500).json({ success: false, message: 'Erro interno ao aplicar advertência: ' + e.message });
    }
});

app.get('/api/membro/carteira/:nickname', async (req, res) => {
    try {
        const { nickname } = req.params;
        const membro = await User.findOne(
            { nickname: new RegExp(`^${nickname}$`, 'i') },
            'carteiraSaldo ultimoCicloMissoes missoesConcluidasCiclo historicoMissoes'
        );

        if (!membro) {
            return res.json({ success: false, message: 'Membro não encontrado.' });
        }

        const cicloAtual = obterDataCicloBrasil();

        if (membro.ultimoCicloMissoes !== cicloAtual) {
            membro.missoesConcluidasCiclo = [];
            membro.ultimoCicloMissoes = cicloAtual;
            await membro.save();
        }

        const extrato = Array.isArray(membro.historicoMissoes) ? membro.historicoMissoes.slice(-15) : [];

        res.json({
            success: true,
            saldo: membro.carteiraSaldo !== undefined ? membro.carteiraSaldo : 0,
            missoes: membro.missoesConcluidasCiclo || [],
            extrato: extrato
        });
    } catch (error) {
        console.error("Erro ao carregar carteira:", error);
        res.status(500).json({ success: false, message: 'Erro ao carregar carteira.' });
    }
});

app.post('/api/membro/carteira/atualizar', async (req, res) => {
    try {
        const { nickname, saldoTotal, motivo, ciclo, comprovantePrint } = req.body;
        if (!nickname) return res.status(400).json({ success: false, message: 'Nickname obrigatório.' });

        const membro = await User.findOne(
            { nickname: new RegExp('^' + nickname.trim() + '$', 'i') },
            'carteiraSaldo ultimoCicloMissoes missoesConcluidasCiclo historicoMissoes'
        );
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        const saldoFinal = saldoTotal !== undefined ? Number(saldoTotal) : (membro.carteiraSaldo || 0);
        const cicloAtualBrasil = obterDataCicloBrasil();

        membro.carteiraSaldo = saldoFinal;
        membro.ultimoCicloMissoes = cicloAtualBrasil;

        if (!membro.missoesConcluidasCiclo) {
            membro.missoesConcluidasCiclo = [];
        }

        membro.missoesConcluidasCiclo.push({
            ciclo: ciclo || cicloAtualBrasil,
            concluida: true
        });

        if (comprovantePrint) {
            membro.historicoMissoes = membro.historicoMissoes || [];
            membro.historicoMissoes.push({
                data: new Date(),
                ciclo: ciclo || cicloAtualBrasil,
                motivo: motivo || 'Missão Diária',
                comprovante: comprovantePrint
            });
            // Mantém no máximo as últimas 30 missões no documento para controlar tamanho
            if (membro.historicoMissoes.length > 30) {
                membro.historicoMissoes = membro.historicoMissoes.slice(-30);
            }
        }

        await membro.save();

        await registarLogAdmin(
            nickname,
            'Missão Diária Concluída',
            `Completou missão no ciclo ${ciclo || cicloAtualBrasil}. Novo Saldo na Carteira: R$ ${saldoFinal.toLocaleString('pt-BR')}`
        );

        res.json({ success: true, message: 'Carteira atualizada com sucesso!', saldo: saldoFinal });
    } catch (e) {
        console.error("Erro ao atualizar carteira/missão:", e);
        res.status(500).json({ success: false, message: 'Erro ao atualizar carteira.' });
    }
});

app.get('/api/admin/membro/missoes/:id', async (req, res) => {
    try {
        const { id } = req.params;
        let query = { _id: id };
        if (!id.match(/^[0-9a-fA-F]{24}$/)) {
            query = { nickname: new RegExp('^' + decodeURIComponent(id) + '$', 'i') };
        }

        const membro = await User.findOne(query, 'nickname cargo historicoMissoes missoesDiarias carteiraSaldo').lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        let listaMissoes = membro.historicoMissoes || [];
        if (listaMissoes.length === 0 && membro.missoesDiarias) {
            membro.missoesDiarias.forEach(m => {
                if (m.fotoComprovante || m.comprovante) {
                    listaMissoes.push({
                        data: m.data || new Date(),
                        ciclo: 'Atual',
                        motivo: m.titulo || 'Missão Concluída',
                        comprovante: m.fotoComprovante || m.comprovante
                    });
                }
            });
        }

        res.json({
            success: true,
            nickname: membro.nickname,
            cargo: membro.cargo,
            saldo: membro.carteiraSaldo !== undefined ? membro.carteiraSaldo : 0,
            historicoMissoes: listaMissoes
        });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao carregar histórico de missões.' });
    }
});

app.get('/api/admin/membro/historico-completo/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const paramLimpo = decodeURIComponent(id || '').trim();

        let query = null;
        if (paramLimpo.match(/^[0-9a-fA-F]{24}$/)) {
            query = { _id: paramLimpo };
        } else if (paramLimpo) {
            query = { nickname: new RegExp('^' + escaparRegex(paramLimpo) + '$', 'i') };
        }

        if (!query) {
            return res.status(400).json({ success: false, message: 'Identificador de membro inválido.' });
        }

        const membro = await User.findOne(query, 'nickname cargo status historicoTurnos carteiraSaldo').lean();
        if (!membro) {
            return res.status(404).json({ success: false, message: 'Membro não encontrado na base de dados.' });
        }

        const resumoRank = await obterPosicaoEResumoRanking(membro.nickname);

        let dataCorteSemanaAdm = null;
        try {
            const configRanking = await ConfigSorteio.collection.findOne({ chave: 'config_ranking_semanal' });
            if (configRanking && configRanking.dataUltimoReset) {
                const ts = new Date(configRanking.dataUltimoReset).getTime();
                if (!isNaN(ts)) dataCorteSemanaAdm = ts;
            }
        } catch (eConf) {}

        let somaSegsSemanaAdm = 0;
        const turnosSanitizados = (membro.historicoTurnos || []).map((t, idx) => {
            const fimTurno = t.fimEm ? new Date(t.fimEm) : (t.data ? new Date(t.data) : new Date());
            const duracaoSegundos = (typeof t.segundosTotais === 'number' && !isNaN(t.segundosTotais) && t.segundosTotais > 0)
                ? t.segundosTotais
                : converterDuracaoParaSegundos(t.duracao);

            const tsTurno = (t.data ? new Date(t.data).getTime() : fimTurno.getTime());
            const pertenceSemana = !dataCorteSemanaAdm || (tsTurno > dataCorteSemanaAdm);
            const motivoStr = String(t.motivoEncerramento || '');
            const fotoStr = String(t.fotoComprovante || '');
            const ehManual = !!t.manual ||
                motivoStr.toLowerCase().includes('injeção') || motivoStr.toLowerCase().includes('injecao') || motivoStr.toLowerCase().includes('mestre') ||
                fotoStr.toLowerCase().includes('injeção') || fotoStr.toLowerCase().includes('injecao') || fotoStr.toLowerCase().includes('mestre');

            const ehValidoRanking = ehManual || turnoEstaNoHorarioPermitido(t);

            const anteriorSemanaSegs = somaSegsSemanaAdm;
            if (pertenceSemana && ehValidoRanking && duracaoSegundos > 0) {
                somaSegsSemanaAdm += duracaoSegundos;
            }
            const resultanteSemanaSegs = somaSegsSemanaAdm;

            let inicioTurno = null;
            if (t.inicioEm && !isNaN(new Date(t.inicioEm).getTime())) {
                inicioTurno = new Date(t.inicioEm);
            } else if (duracaoSegundos > 0 && !isNaN(fimTurno.getTime())) {
                inicioTurno = new Date(fimTurno.getTime() - (duracaoSegundos * 1000));
            } else {
                inicioTurno = fimTurno;
            }

            const intervaloMs = Math.max(0, fimTurno.getTime() - inicioTurno.getTime());
            const intervaloSegs = Math.floor(intervaloMs / 1000);
            const pausaSegs = Math.max(0, intervaloSegs - duracaoSegundos);

            return {
                _id: t._id ? String(t._id) : `t_${idx}_${Date.now()}`,
                data: t.data || fimTurno,
                inicioEm: inicioTurno,
                fimEm: fimTurno,
                duracao: t.duracao || converterSegundosParaDuracao(duracaoSegundos),
                segundosTotais: duracaoSegundos,
                horasSemanaAnterioresFormatado: converterSegundosParaDuracao(anteriorSemanaSegs),
                horasSemanaResultanteFormatado: converterSegundosParaDuracao(resultanteSemanaSegs),
                totalAcumuladoFormatado: converterSegundosParaDuracao(resultanteSemanaSegs),
                posicaoRanking: t.posicaoRanking || resumoRank.posicao,
                ajustePausaFormatado: t.ajustePausaFormatado || (pausaSegs > 30 ? converterSegundosParaDuracao(pausaSegs) : '00:00:00'),
                motivoEncerramento: t.motivoEncerramento || (ehManual ? 'Injeção Manual' : 'Concluído'),
                fotoComprovante: t.fotoComprovante || '',
                comprovantesVerificacao: Array.isArray(t.comprovantesVerificacao) ? t.comprovantesVerificacao : [],
                manual: ehManual
            };
        });

        res.json({
            success: true,
            nickname: membro.nickname || 'Operacional',
            cargo: membro.cargo || 'Privado',
            status: membro.status || 'Ativo',
            posicaoRanking: resumoRank.posicao,
            totalHorasRanking: resumoRank.totalFormatado,
            historicoTurnos: turnosSanitizados
        });
    } catch (e) {
        console.error(`[ERRO HISTÓRICO ADM] Falha ao carregar histórico do membro ID/Nick "${req.params.id}":`, e);
        res.status(500).json({
            success: false,
            message: 'Erro interno ao processar histórico completo: ' + (e.message || 'Falha no banco.')
        });
    }
});

app.get(['/api/membro/em-plantao', '/api/membro/em-plantao/:nickname'], async (req, res) => {
    try {
        let nickname = req.params.nickname || req.query.nickname;
        if (!nickname) {
            const membrosAtivos = await User.find(
                { $or: [{ emPlantao: true }, { estadoTurno: { $in: ['ativo', 'pausado'] } }] },
                'nickname cargo emPlantao estadoTurno inicioPlantao segundosAcumulados fotoComprovanteAtiva'
            ).lean();
            return res.json({
                success: true,
                emPlantao: membrosAtivos,
                emPlantaoLista: membrosAtivos
            });
        }

        const membro = await User.findOne(
            { nickname: new RegExp('^' + nickname + '$', 'i') },
            'emPlantao estadoTurno inicioPlantao segundosAcumulados fotoComprovanteAtiva'
        ).lean();
        if (!membro) {
            return res.json({ success: true, emPlantao: false, estadoTurno: 'parado', inicioPlantao: null, segundosAcumulados: 0 });
        }

        res.json({
            success: true,
            emPlantao: !!membro.emPlantao,
            estadoTurno: membro.estadoTurno || 'parado',
            inicioPlantao: membro.inicioPlantao || null,
            segundosAcumulados: membro.segundosAcumulados || 0,
            fotoComprovanteAtiva: membro.fotoComprovanteAtiva || ''
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro ao verificar status de plantão.' });
    }
});

app.get('/api/admin/logs', async (req, res) => {
    try {
        const logs = await LogAdmin.find().sort({ data: -1 }).limit(100).lean();
        res.json({ success: true, logs });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao carregar logs.' });
    }
});

app.get('/api/admin/membro/historico/:nickname', async (req, res) => {
    try {
        const nickname = req.params.nickname;
        let query = { nickname: new RegExp('^' + decodeURIComponent(nickname) + '$', 'i') };
        if (nickname.match(/^[0-9a-fA-F]{24}$/)) {
            query = { $or: [{ nickname: new RegExp('^' + nickname + '$', 'i') }, { _id: nickname }] };
        }

        let membro = await User.findOne(query, 'nickname cargo status historicoTurnos historicoPromocoes historicoSorteios caixaEntrada').lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        const ultimoTurno = membro.historicoTurnos && membro.historicoTurnos.length > 0 ? membro.historicoTurnos[membro.historicoTurnos.length - 1] : null;

        res.json({
            success: true,
            membro: {
                nickname: membro.nickname,
                cargo: membro.cargo || 'Privado',
                status: membro.status || 'Ativo',
                ultimoPlantao: ultimoTurno ? `${ultimoTurno.duracao} (${new Date(ultimoTurno.data).toLocaleDateString()})` : 'Nenhum plantão'
            },
            historicoTurnos: membro.historicoTurnos || [],
            historicoPromocoes: membro.historicoPromocoes || [],
            historicoSorteios: membro.historicoSorteios || [],
            caixaEntrada: membro.caixaEntrada || []
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro no servidor.' });
    }
});

app.get('/api/admin/membros', async (req, res) => {
  try {
    // Projeta turnos com slice reduzido e campos leves para evitar alocação de objetos pesados
    const membros = await User.find(
      {},
      {
        nickname: 1,
        cargo: 1,
        status: 1,
        emPlantao: 1,
        'historicoTurnos.duracao': 1,
        'historicoTurnos.data': 1
      }
    ).lean();

    const membrosFormatados = membros.map(m => {
      const turnosRaw = Array.isArray(m.historicoTurnos) ? m.historicoTurnos : [];
      const turnos = turnosRaw.slice(-25);
      const totalSegundosAcumulados = turnos.reduce((acc, t) => acc + converterDuracaoParaSegundos(t.duracao), 0);
      const totalHorasFormatado = converterSegundosParaDuracao(totalSegundosAcumulados);

      const ultimoTurno = turnos.length > 0 ? turnos[turnos.length - 1] : null;
      return {
        _id: m._id,
        nickname: m.nickname,
        cargo: m.cargo || 'Privado',
        status: m.status || 'ativo',
        emPlantao: !!m.emPlantao,
        ultimoPlantao: totalSegundosAcumulados > 0
          ? `Total: ${totalHorasFormatado} (${turnos.length} turnos)`
          : (ultimoTurno && ultimoTurno.data ? `${ultimoTurno.duracao || '00:00:00'} (${new Date(ultimoTurno.data).toLocaleDateString()})` : 'Nenhum plantão registado')
      };
    });
    res.json({ success: true, membros: membrosFormatados });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erro ao carregar efetivo.' });
  }
});

app.get('/api/admin/estatisticas', async (req, res) => {
    try {
        const [totalRegistados, ativos, pendentes, emPlantao] = await Promise.all([
            User.countDocuments(),
            User.countDocuments({ status: 'ativo' }),
            User.countDocuments({ status: 'pendente' }),
            User.countDocuments({ emPlantao: true })
        ]);

        res.json({
            success: true,
            estatisticas: { totalRegistados, ativos, pendentes, emPlantao }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro ao carregar estatísticas.' });
    }
});

app.put('/api/admin/membro/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { status, cargo, autor } = req.body;
        const membroAntigo = await User.findById(id, 'nickname cargo status').lean();
        if (!membroAntigo) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        if (cargo && (cargo === 'Coronel' || cargo === 'Coronel All')) {
            const autorLimpo = (autor || '').toLowerCase().trim();
            if (autorLimpo !== 'mestre') {
                return res.status(403).json({ success: false, message: 'Acesso negado. Apenas a conta Mestre pode promover para Coronel ou Coronel All.' });
            }
        }

        const updateData = {};
        if (status) updateData.status = status;
        if (cargo) updateData.cargo = cargo;

        const membro = await User.findByIdAndUpdate(id, { $set: updateData }, { returnDocument: 'after', select: 'nickname cargo status role' }).lean();
        const nomeAutor = autor || 'Comando';

        if (cargo && cargo !== membroAntigo.cargo) {
            const acaoStr = cargoAniPrecedencia(cargo, membroAntigo.cargo) ? 'Promoção de Cargo' : 'Alteração / Rebaixamento de Cargo';
            await User.updateOne({ _id: id }, { $push: { historicoPromocoes: { novoCargo: cargo, cargoAnterior: membroAntigo.cargo, data: new Date() } } });
            await registarLogAdmin(nomeAutor, acaoStr, `Membro ${membro.nickname} alterado de ${membroAntigo.cargo} para ${cargo} por ${nomeAutor}`);

            // Notificação individual exclusiva para o membro promovido/alterado
            await enviarNotificacaoMembro(membro._id, {
                titulo: `⭐ ${acaoStr}!`,
                mensagem: `O teu cargo foi atualizado de <b>${membroAntigo.cargo}</b> para <b>${cargo}</b> por ${nomeAutor}.`,
                tag: 'promocao_' + Date.now(),
                url: '/dashboard.html'
            });
        }

        if (status && status !== membroAntigo.status) {
            await registarLogAdmin(nomeAutor, 'Alteração de Status', `Membro ${membro.nickname} alterou status para ${status} por ${nomeAutor}`);
        }

        if (cargo) {
            io.emit('atualizar_cargo_usuario', { nickname: membro.nickname.toLowerCase(), novoCargo: cargo });
        }

        const payloadAtualizacaoMembro = {
            userId: membro._id,
            _id: membro._id,
            nickname: membro.nickname,
            cargo: membro.cargo,
            status: membro.status,
            role: membro.role || 'user'
        };

        io.emit('usuario:atualizado', payloadAtualizacaoMembro);
        io.emit('operacional:atualizado', payloadAtualizacaoMembro);
        io.emit('membro:promovido', payloadAtualizacaoMembro);
        io.emit('atualizar_status_geral_tropa');
        res.json({ success: true, message: 'Membro atualizado com sucesso!', membro });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro ao atualizar membro.' });
    }
});

app.put('/api/admin/membro/:id/senha', async (req, res) => {
    try {
        const { id } = req.params;
        const { novaSenha, autor, autorRole, autorCargo } = req.body || {};

        const senhaLimpa = typeof novaSenha === 'string' ? novaSenha.trim() : '';
        if (!senhaLimpa || senhaLimpa.length < 4) {
            return res.status(400).json({ success: false, message: 'A nova senha deve ter pelo menos 4 caracteres.' });
        }

        const autorLimpo = (autor || '').toString().trim();
        const autorLower = autorLimpo.toLowerCase();
        const roleLower = (autorRole || '').toString().toLowerCase().trim();
        const cargoLower = (autorCargo || '').toString().toLowerCase().trim();

        let autorizado = roleLower === 'admin' || autorLower === 'mestre' || cargoLower === 'general';

        if (!autorizado && autorLimpo) {
            const actorDoc = await User.findOne(
                { nickname: new RegExp('^' + autorLimpo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i') },
                'role cargo nickname'
            ).lean();
            if (actorDoc) {
                const docRole = (actorDoc.role || '').toLowerCase().trim();
                const docCargo = (actorDoc.cargo || '').toLowerCase().trim();
                const docNick = (actorDoc.nickname || '').toLowerCase().trim();
                if (docRole === 'admin' || docCargo === 'general' || docNick === 'mestre') {
                    autorizado = true;
                }
            }
        }

        if (!autorizado) {
            return res.status(403).json({ success: false, message: 'Acesso negado. Apenas ADM, Mestre ou General podem alterar senhas de membros.' });
        }

        const membro = await User.findById(id, '_id nickname password');
        if (!membro) {
            return res.status(404).json({ success: false, message: 'Membro n?o encontrado.' });
        }

        membro.password = senhaLimpa;
        await membro.save();

        const nomeAutor = autorLimpo || 'Comando';
        if (typeof registarLogAdmin === 'function') {
            await registarLogAdmin(nomeAutor, 'Redefini??o de Senha', `Senha do membro ${membro.nickname} redefinida por ${nomeAutor}`);
        }

        return res.json({
            success: true,
            message: `Senha de ${membro.nickname} alterada com sucesso!`
        });
    } catch (error) {
        console.error('Erro ao redefinir senha de membro:', error);
        return res.status(500).json({ success: false, message: 'Erro interno ao redefinir senha do membro.' });
    }
});

function cargoAniPrecedencia(novo, antigo) {
    const hierarquia = ['Privado', 'Soldado', 'Sargento', 'Tenente', 'Major', 'Coronel', 'Coronel All', 'General'];
    return hierarquia.indexOf(novo) > hierarquia.indexOf(antigo);
}

app.put('/api/admin/membro/forcar-fim-turno/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { autor } = req.body;
        const membro = await User.findById(id, 'nickname').lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        await User.updateOne(
            { _id: id },
            {
                $set: {
                    emPlantao: false,
                    estadoTurno: 'parado',
                    inicioPlantao: null,
                    segundosAcumulados: 0,
                    fotoComprovanteAtiva: ''
                }
            }
        );

        io.emit('operacional:turno_atualizado', {
            nickname: membro.nickname.toLowerCase(),
            estadoTurno: 'parado',
            emPlantao: false
        });
        io.emit('atualizar_estado_turno_usuario', { nickname: membro.nickname.toLowerCase() });
        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(autor || 'Comando', 'Fim de Turno Forçado', `Turno de ${membro.nickname} encerrado à força por ${autor || 'Comando'}.`);

        res.json({ success: true, message: `Turno de ${membro.nickname} encerrado à força com sucesso!` });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro ao forçar fim de turno.' });
    }
});

app.put('/api/admin/membro/resetar-turnos/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { autor } = req.body;
        const membro = await User.findByIdAndUpdate(id, { $set: { historicoTurnos: [] } }, { returnDocument: 'after', select: 'nickname' }).lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        io.emit('operacional:turno_atualizado', { nickname: membro.nickname.toLowerCase() });
        io.emit('recarregar_perfil_membro', { id: membro._id, nickname: membro.nickname });
        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(autor || 'Comando', 'Reset de Turnos', `Histórico de turnos de ${membro.nickname} foi limpo por ${autor || 'Comando'}.`);
        res.json({ success: true, message: 'Turnos resetados com sucesso!' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro ao resetar turnos.' });
    }
});

app.delete('/api/admin/membro/:id/turno/:turnoId', async (req, res) => {
    try {
        const { id, turnoId } = req.params;
        const { autor } = req.query;
        const membro = await User.findByIdAndUpdate(
            id,
            { $pull: { historicoTurnos: { _id: turnoId } } },
            { returnDocument: 'after', select: 'nickname' }
        ).lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        io.emit('operacional:turno_atualizado', { nickname: membro.nickname.toLowerCase() });
        io.emit('recarregar_perfil_membro', { id: membro._id, nickname: membro.nickname });
        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(autor || 'Comando', 'Exclusão de Turno Específico', `Um turno foi removido do histórico de ${membro.nickname} por ${autor || 'Comando'}.`);
        res.json({ success: true, message: 'Turno removido com sucesso!' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro ao remover turno.' });
    }
});

app.delete('/api/admin/membro/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { autor } = req.body;
        const membro = await User.findByIdAndDelete(id, { select: 'nickname' }).lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });
        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(autor || 'Comando', 'Demissão / Exclusão', `Membro ${membro.nickname} foi demitido/removido por ${autor || 'Comando'}.`);
        res.json({ success: true, message: 'Membro demitido/removido com sucesso!' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro ao remover membro.' });
    }
});

app.get('/api/admin/ranking/turnos', async (req, res) => {
    try {
        let dataCorte = null;
        try {
            const configRanking = await ConfigSorteio.collection.findOne({ chave: 'config_ranking_semanal' });
            if (configRanking && configRanking.dataUltimoReset) {
                const ts = new Date(configRanking.dataUltimoReset).getTime();
                if (!isNaN(ts)) dataCorte = ts;
            }
        } catch (eConfig) {
            console.warn("Aviso ao buscar data de reset do ranking:", eConfig.message);
        }

        // Projeção dos membros com histórico de turnos ou em plantão ativo no momento
        const membros = await User.find(
            { $or: [{ 'historicoTurnos.0': { $exists: true } }, { emPlantao: true }, { estadoTurno: { $in: ['ativo', 'pausado'] } }] },
            {
                nickname: 1,
                cargo: 1,
                emPlantao: 1,
                estadoTurno: 1,
                inicioPlantao: 1,
                segundosAcumulados: 1,
                'historicoTurnos._id': 1,
                'historicoTurnos.duracao': 1,
                'historicoTurnos.data': 1,
                'historicoTurnos.inicioEm': 1,
                'historicoTurnos.fimEm': 1,
                'historicoTurnos.manual': 1,
                'historicoTurnos.motivoEncerramento': 1,
                'historicoTurnos.segundosTotais': 1
            }
        ).lean();

        const ranking = [];
        for (let i = 0; i < membros.length; i++) {
            const m = membros[i];
            if (!m || !m.nickname) continue;

            let totalSegundos = 0;
            const turnosRaw = Array.isArray(m.historicoTurnos) ? m.historicoTurnos : [];
            const turnos = turnosRaw.slice(-40);
            const turnosProcessadosIds = new Set();

            for (let j = 0; j < turnos.length; j++) {
                const t = turnos[j];
                if (!t || typeof t !== 'object') continue;

                const idTurno = t._id ? String(t._id) : `${t.data || ''}_${t.duracao || ''}_${j}`;
                if (turnosProcessadosIds.has(idTurno)) {
                    continue;
                }
                turnosProcessadosIds.add(idTurno);

                let dataTurnoMs = 0;
                if (t.data) {
                    const parsedData = new Date(t.data).getTime();
                    if (!isNaN(parsedData)) dataTurnoMs = parsedData;
                }
                if (!dataTurnoMs && t.fimEm) {
                    const parsedFim = new Date(t.fimEm).getTime();
                    if (!isNaN(parsedFim)) dataTurnoMs = parsedFim;
                }
                if (!dataTurnoMs && t.inicioEm) {
                    const parsedInicio = new Date(t.inicioEm).getTime();
                    if (!isNaN(parsedInicio)) dataTurnoMs = parsedInicio;
                }

                if (dataCorte && dataTurnoMs > 0 && dataTurnoMs <= dataCorte) {
                    continue;
                }

                const motivoStr = String(t.motivoEncerramento || '').toLowerCase();
                const ehManualInjetado = t.manual === true ||
                    motivoStr.includes('injeção') || motivoStr.includes('injecao') || motivoStr.includes('mestre');

                // Injeções manuais ou ajustes do Mestre (General) entram sempre no ranking semanal, independentemente da janela 17h-02h
                if (ehManualInjetado || turnoEstaNoHorarioPermitido(t)) {
                    // O tempo de pausa NÃO entra no ranking: segundosTotais representa exclusivamente o tempo efetivo ativo descontadas as pausas
                    let segTurno = 0;
                    if (typeof t.segundosTotais === 'number' && !isNaN(t.segundosTotais) && t.segundosTotais > 0) {
                        segTurno = Math.floor(t.segundosTotais);
                    } else if (t.duracao) {
                        segTurno = converterDuracaoParaSegundos(t.duracao);
                    }

                    if (segTurno > 0) {
                        totalSegundos += segTurno;
                    }
                }
            }

            // Incorpora o turno ativo atual caso esteja em plantão dentro da janela regulamentar de Brasília
            if (m.estadoTurno === 'ativo' && m.inicioPlantao) {
                const agoraMs = Date.now();
                if (horaBrasiliaEstaNaJanelaTurno(new Date())) {
                    let segundosTurnoAtivo = Number(m.segundosAcumulados || 0);
                    const decorridoAtivo = calcularSegundosValidosNoHorario(m.inicioPlantao, agoraMs);
                    if (decorridoAtivo > 0) segundosTurnoAtivo += decorridoAtivo;
                    totalSegundos += segundosTurnoAtivo;
                }
            } else if (m.estadoTurno === 'pausado' && m.segundosAcumulados > 0) {
                if (horaBrasiliaEstaNaJanelaTurno(new Date())) {
                    totalSegundos += Number(m.segundosAcumulados || 0);
                }
            }

            if (totalSegundos > 0) {
                ranking.push({
                    nickname: String(m.nickname),
                    cargo: String(m.cargo || 'Privado'),
                    totalSegundos: totalSegundos,
                    totalFormatado: converterSegundosParaDuracao(totalSegundos)
                });
            }
        }

        // Ordena por maior tempo válido acumulado e limita aos líderes da tropa
        ranking.sort((a, b) => b.totalSegundos - a.totalSegundos);
        res.json({ success: true, ranking: ranking.slice(0, 10) });
    } catch (error) {
        console.error("[RANKING_500_DEBUG] Erro ao processar GET /api/admin/ranking/turnos:", error && error.message, error && error.stack);
        res.status(500).json({ success: false, message: 'Erro ao carregar ranking de turnos: ' + (error && error.message ? error.message : error) });
    }
});

app.put('/api/admin/ranking/resetar', async (req, res) => {
    try {
        const { adminNickname } = req.body;
        const dataAtualReset = new Date();

        await ConfigSorteio.collection.updateOne(
            { chave: 'config_ranking_semanal' },
            { $set: { chave: 'config_ranking_semanal', dataUltimoReset: dataAtualReset } },
            { upsert: true }
        );

        // Antes de resetar, identifica o Top 1, Top 2 e Top 3 e registra seus títulos no perfil
        try {
            const membrosTurnos = await User.find(
                { 'historicoTurnos.0': { $exists: true } },
                { nickname: 1, cargo: 1, 'historicoTurnos.duracao': 1, 'historicoTurnos.data': 1, 'historicoTurnos.manual': 1, 'historicoTurnos.segundosTotais': 1 }
            ).lean();

            const apuracao = [];
            for (const m of membrosTurnos) {
                let segs = 0;
                const turnos = Array.isArray(m.historicoTurnos) ? m.historicoTurnos.slice(-40) : [];
                for (const t of turnos) {
                    if (t.manual || turnoEstaNoHorarioPermitido(t)) {
                        segs += (t.segundosTotais || converterDuracaoParaSegundos(t.duracao));
                    }
                }
                if (segs > 0) apuracao.push({ id: m._id, nickname: m.nickname, cargo: m.cargo, segundos: segs });
            }

            apuracao.sort((a, b) => b.segundos - a.segundos);

            const top1 = apuracao[0];
            const top2 = apuracao[1];
            const top3 = apuracao[2];

            const dataCorteFormat = dataAtualReset.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

            if (top1) {
                await User.updateOne(
                    { _id: top1.id },
                    {
                        $inc: { 'titulosRanking.top1': 1 },
                        $push: { 'titulosRanking.conquistas': { titulo: '🥇 Campeão Semanal (Top 1)', data: dataAtualReset, ciclo: dataCorteFormat } }
                    }
                );
            }
            if (top2) {
                await User.updateOne(
                    { _id: top2.id },
                    {
                        $inc: { 'titulosRanking.top2': 1 },
                        $push: { 'titulosRanking.conquistas': { titulo: '🥈 Vice-Campeão (Top 2)', data: dataAtualReset, ciclo: dataCorteFormat } }
                    }
                );
            }
            if (top3) {
                await User.updateOne(
                    { _id: top3.id },
                    {
                        $inc: { 'titulosRanking.top3': 1 },
                        $push: { 'titulosRanking.conquistas': { titulo: '🥉 Bronze da Tropa (Top 3)', data: dataAtualReset, ciclo: dataCorteFormat } }
                    }
                );
            }
        } catch (errApuracao) {
            console.warn("Aviso ao apurar títulos do ranking:", errApuracao.message);
        }

        const notif = {
            titulo: '🔄 Ranking Semanal Resetado',
            mensagem: 'O comando consolidou os títulos do pódio (Top 1, 2 e 3) e iniciou um novo ciclo semanal no ranking. O seu histórico pessoal de horas continua guardado no perfil!',
            data: dataAtualReset
        };

        await User.updateMany({}, { $push: { caixaEntrada: notif } });
        io.emit('recarregar_perfil_membro', {});
        io.emit('ranking:atualizado');
        io.emit('atualizar_status_geral_tropa');

        await registarLogAdmin(adminNickname || 'Comando', 'Reset de Ranking', `Novo ciclo semanal iniciado por ${adminNickname || 'Comando'}.`);
        res.json({ success: true, message: 'Ranking semanal resetado com sucesso! O histórico dos membros foi preservado.' });
    } catch (e) {
        console.error("[RANKING_500_DEBUG] Erro ao processar PUT /api/admin/ranking/resetar:", e && e.message, e && e.stack);
        res.status(500).json({ success: false, message: 'Erro ao resetar ranking.' });
    }
});

app.post('/api/admin/notificar/ranking', async (req, res) => {
    try {
        const notif = {
            titulo: '📊 Posição do Ranking',
            mensagem: 'O comando atualizou as notificações relativas ao ranking semanal de horas.',
            data: new Date()
        };
        await User.updateMany({}, { $push: { caixaEntrada: notif } });
        res.json({ success: true, message: 'Notificações enviadas!' });
    } catch (e) {
        console.error("[RANKING_500_DEBUG] Erro ao processar POST /api/admin/notificar/ranking:", e && e.message, e && e.stack);
        res.status(500).json({ success: false, message: 'Erro ao enviar notificações.' });
    }
});

app.post('/api/admin/mestre/adicionar-tempo', async (req, res) => {
    try {
        const { adminNickname, targetNickname, horas, minutos, segundos, motivo } = req.body;

        if (!adminNickname || adminNickname.toLowerCase().trim() !== 'mestre') {
            return res.status(403).json({ success: false, message: 'Acesso negado. Apenas a conta Mestre pode injetar tempo.' });
        }
        if (!targetNickname) {
            return res.status(400).json({ success: false, message: 'Nickname do membro alvo é obrigatório.' });
        }

        const h = parseInt(horas, 10) || 0;
        const m = parseInt(minutos, 10) || 0;
        const s = parseInt(segundos, 10) || 0;
        const totalSegundos = (h * 3600) + (m * 60) + s;

        if (totalSegundos <= 0) {
            return res.status(400).json({ success: false, message: 'O tempo a adicionar deve ser superior a 0.' });
        }

        const duracaoFormatada = converterSegundosParaDuracao(totalSegundos);

        const agoraInjecao = new Date();
        const dataInicioEstimada = new Date(agoraInjecao.getTime() - (totalSegundos * 1000));
        const motivoDescricao = motivo ? String(motivo).trim() : 'Injeção Manual por Mestre';

        const resumoRank = await obterPosicaoEResumoRanking(targetNickname);

        const novoTurnoManual = {
            data: agoraInjecao,
            inicioEm: dataInicioEstimada,
            fimEm: agoraInjecao,
            duracao: duracaoFormatada,
            segundosTotais: totalSegundos,
            manual: true,
            posicaoRanking: resumoRank.posicao,
            totalAcumuladoFormatado: resumoRank.totalFormatado,
            motivoEncerramento: `Injeção Manual por Mestre: ${motivoDescricao}`,
            fotoComprovante: motivo ? `Injeção Manual por Mestre: ${motivoDescricao}` : 'Injeção Manual por Mestre',
            comprovantesVerificacao: []
        };

        const notif = {
            titulo: '⏱️ Tempo Adicionado Manualmente',
            mensagem: `O Comando (Mestre) adicionou ${duracaoFormatada} ao teu histórico. Motivo: ${motivo || 'Ajuste operacional'}.`,
            data: new Date()
        };

        // Adiciona apenas ao histórico sem alterar estadoTurno, inicioPlantao nem segundosAcumulados do plantão ativo
        const resultado = await User.updateOne(
            { nickname: new RegExp('^' + targetNickname.trim() + '$', 'i') },
            { $push: { historicoTurnos: novoTurnoManual, caixaEntrada: notif } }
        );

        if (resultado.matchedCount === 0) return res.status(404).json({ success: false, message: 'Membro alvo não encontrado.' });

        io.emit('operacional:turno_atualizado', { nickname: targetNickname.toLowerCase() });
        io.emit('recarregar_perfil_membro', { nickname: targetNickname });
        io.emit('ranking:atualizado');
        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(adminNickname, 'Injeção Manual de Tempo', `Adicionado ${duracaoFormatada} para ${targetNickname} por Mestre. Motivo: ${motivo}`);
        res.json({ success: true, message: `Adicionado com sucesso ${duracaoFormatada} para ${targetNickname}!` });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Erro interno ao adicionar tempo: ' + error.message });
    }
});

app.get('/api/membro/provas/status/:nickname', async (req, res) => {
    try {
        const membro = await User.findOne(
            { nickname: new RegExp('^' + req.params.nickname + '$', 'i') },
            'cargo cooldownProvaAte historicoTurnos.duracao historicoTurnos.data historicoTurnos.manual'
        ).lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        let horasRestantesCooldown = 0;
        let bloqueadoPorCooldown = false;
        if (membro.cooldownProvaAte) {
            const dataCooldown = new Date(membro.cooldownProvaAte);
            const agora = new Date();
            if (agora < dataCooldown) {
                bloqueadoPorCooldown = true;
                horasRestantesCooldown = Math.ceil((dataCooldown - agora) / (1000 * 60 * 60));
            }
        }

        const turnosValidos = (membro.historicoTurnos || []).filter(t => turnoEstaNoHorarioPermitido(t));
        const totalSegundos = turnosValidos.reduce((acc, t) => acc + converterDuracaoParaSegundos(t.duracao), 0);
        const totalHoras = totalSegundos / 3600;

        const configHoras = await obterConfigHorasProvas();
        const cargoAtual = membro.cargo || 'Privado';

        // Lista completa de todas as provas para consulta transparente de metas por qualquer soldado
        const catalogoProvas = [
            {
                cargoAlvo: 'Sargento',
                horasExigidas: configHoras.sargento,
                dificuldade: 'Nível 1 (Básico)',
                descricao: 'Conduta disciplinar (Cap. 4), regras de formação militar em 5 minutos (Cap. 5) e Códigos Q fundamentais (QSL, QAP, QTH, QTA).',
                liberada: totalHoras >= configHoras.sargento && (cargoAtual === 'Soldado' || cargoAtual === 'Privado')
            },
            {
                cargoAlvo: 'Tenente',
                horasExigidas: configHoras.tenente,
                dificuldade: 'Nível 2 (Intermediário)',
                descricao: 'Comando de patrulhas mistas, hierarquia e fonia de rádio (Cap. 6), cumprimento de 7h semanais e limite de 3 dias de ausência (Cap. 7) e regras de pacificação.',
                liberada: totalHoras >= configHoras.tenente && cargoAtual === 'Sargento'
            },
            {
                cargoAlvo: 'Major',
                horasExigidas: configHoras.major,
                dificuldade: 'Nível 3 (Avançado)',
                descricao: 'Gestão tática do efetivo, coordenação de C4/COPOM, sanções por vazamento e conluio (Cap. 4), derrotas territoriais e Códigos Q de comando geral.',
                liberada: totalHoras >= configHoras.major && cargoAtual === 'Tenente'
            },
            {
                cargoAlvo: 'Coronel',
                horasExigidas: configHoras.coronel || 100,
                dificuldade: 'Nível Máximo (Exame Supremo - 100 Horas)',
                descricao: 'A mais difícil e abrangente avaliação do Exército Brasileiro! Cobra todas as regras do regulamento, autoridade disciplinar autônoma, limite de 8 líderes (7 Coronéis + 1 General), as 3 vagas de plantão de 3h, elaboração rigorosa de relatório de recrutamento/farda e responsabilidade pelas missões do efetivo.',
                liberada: totalHoras >= (configHoras.coronel || 100) && cargoAtual === 'Major'
            }
        ];

        let provaDisponivelPara = null;
        let horasNecessariasProxima = 0;

        if (cargoAtual === 'Soldado' || cargoAtual === 'Privado') {
            horasNecessariasProxima = configHoras.sargento;
            if (totalHoras >= configHoras.sargento) provaDisponivelPara = 'Sargento';
        } else if (cargoAtual === 'Sargento') {
            horasNecessariasProxima = configHoras.tenente;
            if (totalHoras >= configHoras.tenente) provaDisponivelPara = 'Tenente';
        } else if (cargoAtual === 'Tenente') {
            horasNecessariasProxima = configHoras.major;
            if (totalHoras >= configHoras.major) provaDisponivelPara = 'Major';
        } else if (cargoAtual === 'Major') {
            horasNecessariasProxima = configHoras.coronel || 100;
            if (totalHoras >= (configHoras.coronel || 100)) provaDisponivelPara = 'Coronel';
        }

        const horasFaltando = Math.max(0, (horasNecessariasProxima - totalHoras).toFixed(1));

        res.json({
            success: true,
            bloqueadoPorCooldown,
            horasRestantes: horasRestantesCooldown,
            totalHoras: totalHoras.toFixed(1),
            cargoAtual,
            provaDisponivelPara,
            horasFaltando,
            catalogoProvas
        });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao verificar status de provas.' });
    }
});

app.post('/api/membro/provas/submeter', async (req, res) => {
    try {
        const { nickname, cargoAlvo, respostas } = req.body;
        const membro = await User.findOne({ nickname: new RegExp('^' + nickname + '$', 'i') }, '_id cargo').lean();
        if (!membro) return res.status(404).json({ success: false, message: 'Membro não encontrado.' });

        // Gabaritos oficiais com progressão exata de 3 a 4 perguntas por cargo:
        // Sargento: 7 perguntas | Tenente: 11 perguntas (+4) | Major: 14 perguntas (+3) | Coronel: 18 perguntas (+4, prova suprema entre 15 e 20)
        if (cargoAlvo === 'Sargento') {
            gabarito = {
                q1: 'b', // 5 minutos de formação
                q2: 'b', // Apenas levantar mão
                q3: 'c', // Regra de máscara no rádio
                q4: 'a', // Saída de base comunicada
                q5: 'b', // QSL, QAP, QTH, QTA
                q6: 'b', // Armas no coldre
                q7: 'a'  // Respeito à cadeia de comando
            };
        } else if (cargoAlvo === 'Tenente') {
            gabarito = {
                q1: 'c', // 7h semanais e máx 3 dias
                q2: 'b', // Tratamento formal ao oficial
                q3: 'c', // QSY, QSP, QTC, QRT
                q4: 'a', // Antecedência de 24h e 10 policiais
                q5: 'b', // QAP 1, QAP 2 e VTR
                q6: 'b', // Punições de invasão (INA e FAIL)
                q7: 'a', // Composição da patrulha mista (1 Ten, 1 Sarg, 1 Priv)
                q8: 'c', // QRA, QTH, QRU
                q9: 'b', // Proibição de celular e conversa paralela
                q10: 'a', // Invasão ao PS das 08h-12h e 13h-00h
                q11: 'c'  // Regra de reparo imediato de viatura
            };
        } else if (cargoAlvo === 'Major') {
            gabarito = {
                q1: 'a', // Pacificação às máfias e facções
                q2: 'c', // QST, QSM, QTE, QSO
                q3: 'b', // Inatividade 24h facção e 12h máfia
                q4: 'c', // Traição militar / conluio
                q5: 'b', // Formação em 5 min no C4/COPOM
                q6: 'b', // Fiscalização de 7h e 3 dias
                q7: 'b', // Maleta durante invasão no EB
                q8: 'a', // Proibição de aliados
                q9: 'b', // QRG, QTR, QTU
                q10: 'c', // Procedimento disciplinar gravíssimo
                q11: 'a', // Condução irresponsável e VTR particular
                q12: 'b', // Pausa obrigatória na quinta das 22h-23h
                q13: 'a', // Invasão de famílias ao EB proibida
                q14: 'c'  // Fonia em silêncio (QRL) em formação
            };
        } else if (cargoAlvo === 'Coronel') {
            // PROVA DE CORONEL SUPREMA (18 perguntas profundas cobrindo todo o regulamento e plantão de 3h)
            gabarito = {
                q1: 'c', // Horário regulamentar 17h às 02h e dispensa com líderes
                q2: 'b', // Limite máximo de líderes (7 Coronéis + 1 General = 8)
                q3: 'a', // Autonomia disciplinar sumária do Coronel e General
                q4: 'c', // Plantão de Coronel (3h, até 3 vagas, aviso geral de liderança)
                q5: 'b', // Relatório de recrutamento e fardamento com WhatsApp e level
                q6: 'a', // Cap. 4.16 e 4.17 (Máscara e Saída de Base)
                q7: 'c', // Cap. 5.1 e 5.2 (Formação 5 min e levantar mão)
                q8: 'b', // Cap. 7.1 e 7.2 (7h semanais e 3 dias de ausência)
                q9: 'b', // Códigos Q de tráfego e comando (QRL, QSL, QSY, QTR, QTC)
                q10: 'a', // Sanções e proibição de teaser/cassetete em pacificação
                q11: 'c', // Rebaixamento / Sanção por negligência do Coronel de Turno
                q12: 'b', // Fiscalização de fardamento militar e identificação
                q13: 'a', // Limite de 1 plantão ativo simultâneo por Coronel
                q14: 'b', // Exclusividade de armas letais em operações
                q15: 'c', // Regra de inatividade pós-vitória (24h facção / 12h máfia)
                q16: 'a', // Vazamento de informações e conluio (exclusão sumária)
                q17: 'b', // Procedimento de preenchimento e cobrança do relatório
                q18: 'c'  // Supervisão das missões do efetivo durante o plantão
            };
        } else {
            gabarito = { q1: 'a', q2: 'b', q3: 'b' };
        }

        let totalPerguntas = Object.keys(gabarito).length;
        let acertos = 0;
        for (const [chave, respEsperada] of Object.entries(gabarito)) {
            if (respostas && String(respostas[chave]).toLowerCase() === respEsperada) {
                acertos++;
            }
        }

        const aprovado = totalPerguntas > 0 ? (acertos / totalPerguntas) >= 0.7 : false;

        if (aprovado) {
            await User.updateOne(
                { _id: membro._id },
                {
                    $set: { cargo: cargoAlvo, cooldownProvaAte: null },
                    $push: {
                        historicoPromocoes: { novoCargo: cargoAlvo, cargoAnterior: membro.cargo, data: new Date() }
                    }
                }
            );

            // Notificação individual exclusiva de aprovação no exame
            await enviarNotificacaoMembro(membro._id, {
                titulo: '🎉 Aprovado no Exame Oficial!',
                mensagem: `Parabéns! Foste aprovado no exame e promovido a <b>${cargoAlvo}</b>!`,
                tag: 'aprovado_prova_' + Date.now(),
                url: '/dashboard.html'
            });

            const payloadExame = {
                userId: membro._id,
                _id: membro._id,
                nickname: nickname,
                cargo: cargoAlvo,
                status: 'ativo'
            };
            io.emit('usuario:atualizado', payloadExame);
            io.emit('operacional:atualizado', payloadExame);
            io.emit('membro:promovido', payloadExame);
            io.emit('atualizar_status_geral_tropa');
            io.emit('atualizar_cargo_usuario', { nickname: nickname.toLowerCase(), novoCargo: cargoAlvo });
            await registarLogAdmin(nickname, 'Aprovação em Exame', `Membro aprovado em exame e promovido a ${cargoAlvo}.`);
            res.json({ success: true, aprovado: true, message: `Parabéns! Passaste na prova e foste promovido a ${cargoAlvo}!` });
        } else {
            const dataCooldown = new Date();
            dataCooldown.setHours(dataCooldown.getHours() + 24);
            await User.updateOne({ _id: membro._id }, { $set: { cooldownProvaAte: dataCooldown } });

            await enviarNotificacaoMembro(membro._id, {
                titulo: '📝 Resultado do Exame',
                mensagem: `Exame finalizado com ${acertos}/${totalPerguntas} acertos. Novo teste disponível em 24h.`,
                tag: 'resultado_prova_' + Date.now(),
                url: '/dashboard.html'
            });

            await registarLogAdmin(nickname, 'Reprovação em Exame', `Membro reprovado no exame para ${cargoAlvo}.`);
            res.json({ success: true, aprovado: false, message: `Infelizmente obtiviste ${acertos}/${totalPerguntas} acertos. Cooldown de 24h ativado.` });
        }
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro interno ao processar prova.' });
    }
});

async function obterConfigSorteio() {
    let config = await ConfigSorteio.collection.findOne({ chave: 'sorteio_ativo' });
    if (!config) {
        const novoConfig = {
            chave: 'sorteio_ativo',
            ganhadoresCiclo: [],
            dataUltimoReset: null,
            dataUltimoResetUmTurno: null,
            cicloReset: obterDataCicloBrasil()
        };
        await ConfigSorteio.collection.updateOne(
            { chave: 'sorteio_ativo' },
            { $set: novoConfig },
            { upsert: true }
        );
        return novoConfig;
    }
    return config;
}

app.get('/api/admin/sorteio/status', async (req, res) => {
    try {
        const config = await obterConfigSorteio();
        res.json({ success: true, agendamento: null, ganhadoresCiclo: config.ganhadoresCiclo || [] });
    } catch (e) {
        res.json({ success: true, agendamento: null, ganhadoresCiclo: [] });
    }
});

app.get('/api/admin/sorteio/elegiveis', async (req, res) => {
  try {
    const config = await obterConfigSorteio();
    const ganhadoresCiclo = config.ganhadoresCiclo || [];
    const cicloAtual = obterDataCicloBrasil();

    // Se o corte foi feito no mesmo ciclo operacional, respeita o timestamp do reset persistido
    let dataCorte = null;
    if (config.dataUltimoReset && config.cicloReset === cicloAtual) {
        dataCorte = new Date(config.dataUltimoReset).getTime();
    }

    const membros = await User.find(
        { 'historicoTurnos.0': { $exists: true } },
        {
            nickname: 1,
            cargo: 1,
            'historicoTurnos.duracao': 1,
            'historicoTurnos.data': 1,
            'historicoTurnos.manual': 1
        }
    ).lean();

    const elegiveis = membros.filter(m => {
      const nicknameLower = m.nickname.toLowerCase().trim();
      if (ganhadoresCiclo.includes(nicknameLower)) return false;

      let totalSegundos = 0;
      const turnosRaw = Array.isArray(m.historicoTurnos) ? m.historicoTurnos : [];
      const turnos = turnosRaw.slice(-25);
      for (let i = 0; i < turnos.length; i++) {
          const t = turnos[i];
          const tempoTurno = new Date(t.data).getTime();
          if (dataCorte && tempoTurno <= dataCorte) continue;
          if (turnoEstaNoHorarioPermitido(t) && turnoPertenceAoCicloAtual(t)) {
              totalSegundos += converterDuracaoParaSegundos(t.duracao);
          }
      }

      return totalSegundos >= 7200;
    });

    res.json({ success: true, elegiveis: elegiveis.map(m => ({ id: m._id, nickname: m.nickname, cargo: m.cargo || 'Privado' })) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erro ao carregar elegíveis.' });
  }
});

async function executarResetCiclo(req, res) {
    try {
        const { adminNickname } = req.body || {};
        const agora = new Date();
        const cicloAtual = obterDataCicloBrasil();

        await ConfigSorteio.collection.updateOne(
            { chave: 'sorteio_ativo' },
            {
                $set: {
                    chave: 'sorteio_ativo',
                    dataUltimoReset: agora,
                    cicloReset: cicloAtual
                }
            },
            { upsert: true }
        );

        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(adminNickname || 'Comando', 'Reset de Elegíveis (2h+)', `Lista de elegíveis resetada com persistência por ${adminNickname || 'Comando'}.`);
        res.json({ success: true, message: 'Elegíveis de 2h+ resetados com sucesso no banco de dados!' });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao resetar elegíveis: ' + e.message });
    }
}

app.post('/api/admin/sorteio/resetar-ciclo', async (req, res) => {
    try {
        const { adminNickname } = req.body || {};
        const agora = new Date();
        const cicloAtual = obterDataCicloBrasil();

        await ConfigSorteio.collection.updateOne(
            { chave: 'sorteio_ativo' },
            {
                $set: {
                    chave: 'sorteio_ativo',
                    ganhadoresCiclo: [],
                    dataUltimoReset: agora,
                    dataUltimoResetUmTurno: agora,
                    cicloReset: cicloAtual
                }
            },
            { upsert: true }
        );

        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(adminNickname || 'Comando', 'Reset Geral de Sorteio', `Ciclo e ganhadores zerados por ${adminNickname || 'Comando'}.`);
        res.json({ success: true, message: 'Ciclo completo de sorteio resetado com sucesso!' });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao resetar ciclo: ' + e.message });
    }
});

app.post('/api/admin/sorteio/resetar-elegiveis', executarResetCiclo);

app.post('/api/admin/sorteio/resetar-elegiveis-um-turno', async (req, res) => {
    try {
        const { adminNickname } = req.body || {};
        const agora = new Date();
        const cicloAtual = obterDataCicloBrasil();

        await ConfigSorteio.collection.updateOne(
            { chave: 'sorteio_ativo' },
            {
                $set: {
                    dataUltimoResetUmTurno: agora,
                    cicloResetUmTurno: cicloAtual
                }
            },
            { upsert: true }
        );

        io.emit('atualizar_status_geral_tropa');
        await registarLogAdmin(adminNickname || 'Comando', 'Reset de Elegíveis (1 Turno)', `Lista de elegíveis de 1 turno resetada no banco por ${adminNickname || 'Comando'}.`);
        res.json({ success: true, message: 'Elegíveis de 1 turno resetados com sucesso no banco de dados!' });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao resetar elegíveis de 1 turno: ' + e.message });
    }
});

app.post('/api/admin/sorteio/realizar', async (req, res) => {
  try {
    const { premios, adminNickname } = req.body;
    const config = await obterConfigSorteio();
    const ganhadoresCiclo = config.ganhadoresCiclo || [];
    const dataCorte = config.dataUltimoReset ? new Date(config.dataUltimoReset).getTime() : null;

    const membros = await User.find(
        { 'historicoTurnos.0': { $exists: true } },
        {
            nickname: 1,
            cargo: 1,
            'historicoTurnos.duracao': 1,
            'historicoTurnos.data': 1,
            'historicoTurnos.manual': 1
        }
    ).lean();

    const elegiveis = membros.filter(m => {
      const nicknameLower = m.nickname.toLowerCase().trim();
      if (ganhadoresCiclo.includes(nicknameLower)) return false;

      let totalSegundos = 0;
      const turnosRaw = Array.isArray(m.historicoTurnos) ? m.historicoTurnos : [];
      const turnos = turnosRaw.slice(-25);
      for (let i = 0; i < turnos.length; i++) {
          const t = turnos[i];
          if (dataCorte && new Date(t.data).getTime() <= dataCorte) continue;
          if (turnoEstaNoHorarioPermitido(t) && turnoPertenceAoCicloAtual(t)) {
              totalSegundos += converterDuracaoParaSegundos(t.duracao);
          }
      }

      return totalSegundos >= 7200;
    });

    if (elegiveis.length === 0) {
        return res.json({ success: false, message: 'Não há elegíveis disponíveis no momento.' });
    }

    const premiosLista = premios ? premios.split(',').map(p => p.trim()).filter(Boolean) : ['Prêmio Oficial'];
    const premioSorteado = premiosLista[0] || 'Prêmio Oficial';

    const indiceVencedor = Math.floor(Math.random() * elegiveis.length);
    const vencedor = elegiveis[indiceVencedor];
    const vencedorLower = vencedor.nickname.toLowerCase().trim();

    await ConfigSorteio.collection.updateOne(
        { chave: 'sorteio_ativo' },
        { $addToSet: { ganhadoresCiclo: vencedorLower } },
        { upsert: true }
    );

    const participantesNomes = elegiveis.map(e => e.nickname);

    // Se o prêmio for monetário (ex: R$ 50.000), credita na carteira digital do ganhador
    const matchValorPremio = String(premioSorteado).replace(/\./g, '').match(/R?\$?\s*(\d+)/i);
    let valorMonetarioAdicionado = 0;
    if (matchValorPremio && matchValorPremio[1]) {
        valorMonetarioAdicionado = parseInt(matchValorPremio[1], 10) || 0;
    }

    const updateGanhador = {
        $push: {
            historicoSorteios: { premio: premioSorteado, data: new Date() },
            caixaEntrada: {
                titulo: '🏆 Vencedor da Roleta Oficial!',
                mensagem: `Parabéns! Foste sorteado na roleta oficial de 2h e ganhaste: <b>${premioSorteado}</b>!`,
                data: new Date()
            }
        }
    };

    if (valorMonetarioAdicionado > 0) {
        updateGanhador.$inc = { carteiraSaldo: valorMonetarioAdicionado };
    }

    await User.updateOne({ _id: vencedor._id }, updateGanhador);

    // Dispara Web Push limpo e exclusivo para o vencedor se possuir subscription ativa
    try {
        const ganhadorComPush = await User.findById(vencedor._id, 'pushSubscription').lean();
        if (ganhadorComPush && ganhadorComPush.pushSubscription && ganhadorComPush.pushSubscription.endpoint) {
            const pushPayload = JSON.stringify({
                id: 'sorteio_vencedor_' + Date.now(),
                tag: 'sorteio_vencedor',
                title: '🏆 PARABÉNS! VOCÊ FOI SORTEADO!',
                body: `Você venceu a roleta oficial e ganhou: ${premioSorteado}!`,
                url: '/dashboard.html'
            });
            webpush.sendNotification(ganhadorComPush.pushSubscription, pushPayload).catch(async (err) => {
                if (err.statusCode === 410 || err.statusCode === 404) {
                    await User.updateOne({ _id: vencedor._id }, { $unset: { pushSubscription: 1 } });
                }
            });
        }
    } catch (ePush) {
        console.warn("Aviso ao enviar push ao ganhador:", ePush.message);
    }

    io.emit('girar_roleta_ao_vivo', {
        participantes: participantesNomes,
        vencedor: vencedor.nickname,
        cargoVencedor: vencedor.cargo || 'Privado',
        indiceVencedor: indiceVencedor,
        premio: premioSorteado
    });

    io.emit('vencedor_sorteio_notificacao', {
        nickname: vencedor.nickname,
        premio: premioSorteado,
        modalidade: 'Roleta Oficial (2h+)'
    });
    io.emit('atualizar_status_geral_tropa');

    await registarLogAdmin(adminNickname || 'Comando', 'Giro da Roleta Oficial', `Vencedor: ${vencedor.nickname} | Prêmio: ${premioSorteado} (Realizado por ${adminNickname || 'Comando'})`);

    res.json({
        success: true,
        ganhadores: [{ nickname: vencedor.nickname, cargo: vencedor.cargo, premio: premioSorteado }]
    });
  } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao realizar sorteio na roleta: ' + e.message });
  }
});

app.get('/api/admin/sorteio/elegiveis-um-turno', async (req, res) => {
  try {
    const config = await obterConfigSorteio();
    const ganhadoresCiclo = config.ganhadoresCiclo || [];
    const cicloAtual = obterDataCicloBrasil();

    let dataCorte = null;
    if (config.dataUltimoResetUmTurno && config.cicloResetUmTurno === cicloAtual) {
        dataCorte = new Date(config.dataUltimoResetUmTurno).getTime();
    }

    const membros = await User.find(
        { 'historicoTurnos.0': { $exists: true } },
        {
            nickname: 1,
            cargo: 1,
            'historicoTurnos.data': 1,
            'historicoTurnos.manual': 1
        }
    ).lean();

    const elegiveis = membros.filter(m => {
      const nicknameLower = m.nickname.toLowerCase().trim();
      if (ganhadoresCiclo.includes(nicknameLower)) return false;

      const turnosRaw = Array.isArray(m.historicoTurnos) ? m.historicoTurnos : [];
      const turnos = turnosRaw.slice(-20);

      return turnos.some(t => {
          const tempoTurno = new Date(t.data).getTime();
          if (dataCorte && tempoTurno <= dataCorte) return false;
          return turnoPertenceAoCicloAtual(t);
      });
    });

    res.json({ success: true, elegiveis: elegiveis.map(m => ({ id: m._id, nickname: m.nickname, cargo: m.cargo || 'Privado' })) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erro ao carregar elegíveis de 1 turno.' });
  }
});

app.post('/api/admin/sorteio/realizar-um-turno', async (req, res) => {
  try {
    const { premios, adminNickname } = req.body;
    const config = await obterConfigSorteio();
    const ganhadoresCiclo = config.ganhadoresCiclo || [];

    const membros = await User.find(
        { 'historicoTurnos.0': { $exists: true } },
        {
            nickname: 1,
            cargo: 1,
            'historicoTurnos.data': 1,
            'historicoTurnos.manual': 1
        }
    ).lean();

    const elegiveis = membros.filter(m => {
      const nicknameLower = m.nickname.toLowerCase().trim();
      if (ganhadoresCiclo.includes(nicknameLower)) return false;

      const turnosRaw = Array.isArray(m.historicoTurnos) ? m.historicoTurnos : [];
      const turnos = turnosRaw.slice(-20);

      return turnos.some(t => turnoPertenceAoCicloAtual(t));
    });

    if (elegiveis.length === 0) {
        return res.json({ success: false, message: 'Não há operacionais elegíveis (com turnos hoje e que ainda não ganharam) disponíveis no momento.' });
    }

    const premiosLista = premios ? premios.split(',').map(p => p.trim()).filter(Boolean) : ['Prêmio Oficial'];
    const premioSorteado = premiosLista[0] || 'Prêmio Oficial';

    const indiceVencedor = Math.floor(Math.random() * elegiveis.length);
    const vencedor = elegiveis[indiceVencedor];
    const vencedorLower = vencedor.nickname.toLowerCase().trim();

    await ConfigSorteio.collection.updateOne(
        { chave: 'sorteio_ativo' },
        { $addToSet: { ganhadoresCiclo: vencedorLower } },
        { upsert: true }
    );

    // Se o prêmio for monetário, credita na carteira digital do ganhador
    const matchValorPremio1T = String(premioSorteado).replace(/\./g, '').match(/R?\$?\s*(\d+)/i);
    let valorMonetario1T = 0;
    if (matchValorPremio1T && matchValorPremio1T[1]) {
        valorMonetario1T = parseInt(matchValorPremio1T[1], 10) || 0;
    }

    const updateGanhador1T = {
        $push: {
            historicoSorteios: { premio: premioSorteado, data: new Date() },
            caixaEntrada: {
                titulo: '🏆 Vencedor da Roleta (1 Turno Hoje)!',
                mensagem: `Parabéns! Foste sorteado na roleta diária de 1 turno e ganhaste: <b>${premioSorteado}</b>!`,
                data: new Date()
            }
        }
    };

    if (valorMonetario1T > 0) {
        updateGanhador1T.$inc = { carteiraSaldo: valorMonetario1T };
    }

    await User.updateOne({ _id: vencedor._id }, updateGanhador1T);

    // Envia Web Push para o vencedor se ativo
    try {
        const ganhadorComPush = await User.findById(vencedor._id, 'pushSubscription').lean();
        if (ganhadorComPush && ganhadorComPush.pushSubscription && ganhadorComPush.pushSubscription.endpoint) {
            const pushPayload = JSON.stringify({
                id: 'sorteio_1turno_' + Date.now(),
                tag: 'sorteio_vencedor',
                title: '🏆 PARABÉNS! VOCÊ FOI SORTEADO!',
                body: `Você venceu o sorteio diário de 1 turno e ganhou: ${premioSorteado}!`,
                url: '/dashboard.html'
            });
            webpush.sendNotification(ganhadorComPush.pushSubscription, pushPayload).catch(async (err) => {
                if (err.statusCode === 410 || err.statusCode === 404) {
                    await User.updateOne({ _id: vencedor._id }, { $unset: { pushSubscription: 1 } });
                }
            });
        }
    } catch (ePush) {
        console.warn("Aviso ao enviar push ao ganhador de 1 turno:", ePush.message);
    }

    io.emit('vencedor_sorteio_notificacao', {
        nickname: vencedor.nickname,
        premio: premioSorteado,
        modalidade: 'Sorteio de 1 Turno'
    });
    io.emit('atualizar_status_geral_tropa');

    await registarLogAdmin(adminNickname || 'Comando', 'Giro Roleta 1 Turno Hoje', `Vencedor: ${vencedor.nickname} | Prêmio: ${premioSorteado} (Realizado por ${adminNickname || 'Comando'})`);

    res.json({
        success: true,
        ganhadores: [{ nickname: vencedor.nickname, cargo: vencedor.cargo, premio: premioSorteado }]
    });
  } catch (e) {
        res.status(500).json({ success: false, message: 'Erro ao realizar sorteio: ' + e.message });
  }
});

const usuariosOnline = {};
io.on('connection', (socket) => {
  socket.on('entrar_sala', (data) => {
    let salaId = typeof data === 'string' ? data : (data.salaId || 'sala_geral_salazar');
    let nickname = typeof data === 'string' ? 'Operacional' : (data.nickname || 'Operacional');
    let cargo = typeof data === 'string' ? 'Privado' : (data.cargo || 'Privado');

    socket.join(salaId);
    usuariosOnline[socket.id] = { nickname, cargo, salaId };
    atualizarEstadoOperacional(salaId);
  });

  socket.on('chat_mensagem', (data) => { io.to(data.salaId).emit('receber_mensagem', data); });

  socket.on('entrar_canal_voz', (data) => {
    let salaVozId = (data && data.salaId) ? data.salaId : 'sala_geral_salazar';
    socket.join(salaVozId);
    socket.nicknameVoz = (data && data.nickname) ? data.nickname : 'Operacional';
    socket.cargoVoz = (data && data.cargo) ? data.cargo : 'Privado';
    socket.salaVozId = salaVozId;

    const lista = obterUtilizadoresVoz(salaVozId);
    io.emit('utilizadores_no_voz', { salaId: salaVozId, usuarios: lista });
  });

  socket.on('obter_participantes_voz', (data) => {
    let salaVozId = (data && data.salaId) ? data.salaId : 'sala_geral_salazar';
    socket.emit('utilizadores_no_voz', { salaId: salaVozId, usuarios: obterUtilizadoresVoz(salaVozId) });
  });

  socket.on('sinal_WebRTC', (data) => {
    if (data && data.to) {
      io.to(data.to).emit('sinal_WebRTC', { from: socket.id, signal: data.signal });
    }
  });

  socket.on('admin_mutar_membro', ({ targetSocketId, mutado }) => {
    io.to(targetSocketId).emit('forcar_mute_servidor', { mutado });
  });

  socket.on('sair_canal_voz', () => {
    if (socket.salaVozId) {
      const sala = socket.salaVozId;
      socket.leave(sala);
      socket.salaVozId = null;
      socket.nicknameVoz = null;
      socket.cargoVoz = null;
      io.emit('utilizadores_no_voz', { salaId: sala, usuarios: obterUtilizadoresVoz(sala) });
    }
  });

  socket.on('disconnect', () => {
    const user = usuariosOnline[socket.id];
    if (user) {
      delete usuariosOnline[socket.id];
      atualizarEstadoOperacional(user.salaId);
    }

    if (socket.salaVozId) {
      const sala = socket.salaVozId;
      socket.leave(sala);
      socket.salaVozId = null;
      socket.nicknameVoz = null;
      socket.cargoVoz = null;
      io.emit('utilizadores_no_voz', { salaId: sala, usuarios: obterUtilizadoresVoz(sala) });
    }
  });
});

function obterUtilizadoresVoz(salaVozId) {
  const socketsNaSala = io.sockets.adapter.rooms.get(salaVozId);
  if (!socketsNaSala) return [];

  const lista = [];
  for (const socketId of socketsNaSala) {
      const s = io.sockets.sockets.get(socketId);
      if (s && s.nicknameVoz) {
          lista.push({ id: s.id, nickname: s.nicknameVoz, cargo: s.cargoVoz || 'Privado' });
      }
  }
  return lista;
}

// Endpoint para consulta imediata de quem está no canal de voz sem depender de eventos passados
app.get('/api/voz/participantes/:salaId', (req, res) => {
  const salaId = req.params.salaId || 'sala_geral_salazar';
  res.json({ success: true, salaId, usuarios: obterUtilizadoresVoz(salaId) });
});

async function atualizarEstadoOperacional(salaId) {
  const conexõesNaSala = Object.values(usuariosOnline).filter(u => u.salaId === salaId);
  const unicosMap = {};
  conexõesNaSala.forEach(u => { unicosMap[u.nickname] = u; });
  const listaFormatada = Object.values(unicosMap);
  io.to(salaId).emit('atualizar_usuarios_online', listaFormatada);
  io.emit('atualizar_status_adm', listaFormatada);
}

const PORT = process.env.PORT || 10000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor rodando na porta ${PORT} 🚀`);
});

/* === PROVA_SEMANAL_E_10_QUESTOES_VARIAVEIS === */
const BANCO_10_QUESTOES_BASE = [
  { id: 'q1', pergunta: 'Qual é a postura obrigatória de um membro ao iniciar um turno operacional?', opcoes: { a: 'Manter foco, rádio/comunicação ativa e registro correto', b: 'Ignorar ordens superiores durante o plantão', c: 'Ausentar-se sem aviso prévio' }, correta: 'a' },
  { id: 'q2', pergunta: 'Em caso de dúvida sobre procedimento durante atendimento, qual deve ser a conduta?', opcoes: { a: 'Improvisar sem protocolo', b: 'Consultar as diretrizes oficiais ou a liderança responsável', c: 'Encerrar o turno imediatamente' }, correta: 'b' },
  { id: 'q3', pergunta: 'Como deve ser tratada uma ocorrência com civil ou membro em situação tensa?', opcoes: { a: 'Com calma, clareza e respeito à hierarquia e regras', b: 'Com provocações verbais', c: 'Sem registrar o ocorrido' }, correta: 'a' },
  { id: 'q4', pergunta: 'O que garante a validade das horas acumuladas no sistema de turnos?', opcoes: { a: 'Abertura, confirmação e encerramento regular do turno', b: 'Alterar o relógio do dispositivo', c: 'Deixar o turno aberto indefinidamente sem validação' }, correta: 'a' },
  { id: 'q5', pergunta: 'Qual é a responsabilidade de quem ocupa subpatente (3º, 2º ou 1º grau)?', opcoes: { a: 'Servir de referência técnica e disciplinar para os novatos', b: 'Dispensa de cumprimento de metas e provas', c: 'Atuar sem prestar contas à gestão' }, correta: 'a' },
  { id: 'q6', pergunta: 'Ao receber uma determinação operacional do comando, o que fazer?', opcoes: { a: 'Executar com agilidade e informar a conclusão', b: 'Adiar sem justificativa', c: 'Repassar a outro sem concluir' }, correta: 'a' },
  { id: 'q7', pergunta: 'Qual critério deve orientar promoções e progressão de patentes/graus?', opcoes: { a: 'Desempenho, horas exigidas, conduta e aprovação nas avaliações', b: 'Apenas amizade ou pedido informal', c: 'Sorteio aleatório sem critério' }, correta: 'a' },
  { id: 'q8', pergunta: 'Na avaliação semanal, qual é a nota mínima exigida para aprovação (corte de 70%)?', opcoes: { a: '70% de aproveitamento (mínimo de 7 de 10 questões)', b: '30% de aproveitamento', c: 'Apenas abrir a prova sem responder' }, correta: 'a' },
  { id: 'q9', pergunta: 'O que ocorre com quem reprova ou fica inativo na prova semanal?', opcoes: { a: 'Está sujeito à regressão automática de 1 cargo conforme a regra semanal', b: 'Recebe bônus automático de patente', c: 'Não sofre nenhum efeito no histórico' }, correta: 'a' },
  { id: 'q10', pergunta: 'Ao reportar uma falha ou ocorrência ao ADM, qual informação é essencial?', opcoes: { a: 'Identificação clara, horário/contexto e fatos objetivos', b: 'Apenas um emoji ou mensagem incompleta', c: 'Ocultar detalhes relevantes' }, correta: 'a' },
  { id: 'q11', pergunta: 'Durante um plantão prolongado, o que fazer ao surgir verificação de continuidade?', opcoes: { a: 'Responder dentro do prazo para manter o turno válido', b: 'Ignorar o aviso na tela', c: 'Deslogar sem encerrar corretamente' }, correta: 'a' },
  { id: 'q12', pergunta: 'Qual atitude fortalece o trabalho em equipe entre patentes e subpatentes?', opcoes: { a: 'Comunicação objetiva, apoio mútuo e respeito mútuo', b: 'Competição desleal interna', c: 'Falta de transparência nos registros' }, correta: 'a' },
  { id: 'q13', pergunta: 'Em exames de grau (3º, 2º e 1º grau), o que é avaliado?', opcoes: { a: 'Domínio prático, responsabilidade pelo grau e consistência operacional', b: 'Apenas tempo parado online', c: 'Chute rápido sem leitura' }, correta: 'a' },
  { id: 'q14', pergunta: 'Qual é a conduta correta diante de abuso ou quebra de regra por outro membro?', opcoes: { a: 'Documentar e encaminhar à administração com provas/relato', b: 'Revogar regras por conta própria', c: 'Encobrir infração grave' }, correta: 'a' },
  { id: 'q15', pergunta: 'Por que cada prova possui 10 questões com variação entre aplicações?', opcoes: { a: 'Para avaliar conhecimento real de forma justa e variada', b: 'Para facilitar decorar respostas fixas', c: 'Para reduzir o conteúdo avaliado' }, correta: 'a' }
];

function gerar10QuestoesVariaveis(seedStr = "") {
  const pool = BANCO_10_QUESTOES_BASE.map((q) => ({
    ...q,
    _rnd: Math.random() + (String(seedStr).length * 0.001)
  }));
  pool.sort((a, b) => a._rnd - b._rnd);
  const selecionadas = pool.slice(0, 10).map((item, idx) => {
    const letras = ["a", "b", "c"];
    const pares = letras.map((l) => ({ texto: item.opcoes[l], ehCorreta: l === item.correta }));
    pares.sort(() => Math.random() - 0.5);
    const novasOpcoes = {};
    let novaCorreta = "a";
    pares.forEach((p, i) => {
      const letraDestino = letras[i];
      novasOpcoes[letraDestino] = p.texto;
      if (p.ehCorreta) novaCorreta = letraDestino;
    });
    return {
      numero: idx + 1,
      chave: `q${idx + 1}`,
      pergunta: item.pergunta,
      opcoes: novasOpcoes,
      correta: novaCorreta
    };
  });
  return selecionadas;
}

const HIERARQUIA_CARGOS_PROVA = [
  'Privado', 'Soldado',
  '3º Sargento', '2º Sargento', '1º Sargento', 'Sargento',
  '3º Tenente', '2º Tenente', '1º Tenente', 'Tenente',
  '3º Major', '2º Major', '1º Major', 'Major',
  '3º Coronel', '2º Coronel', '1º Coronel', 'Coronel', 'Coronel All', 'General'
];

function calcularCargoRegressao1Nivel(cargoAtual) {
  const atual = String(cargoAtual || 'Privado').trim();
  const idx = HIERARQUIA_CARGOS_PROVA.findIndex((c) => c.toLowerCase() === atual.toLowerCase());
  if (idx > 0) return HIERARQUIA_CARGOS_PROVA[idx - 1];
  return 'Privado';
}

let estadoProvaSemanalAtiva = {
  ativa: false,
  enviadaEm: null,
  cortePercentual: 70,
  regressaoAutomatica: true,
  totalQuestoes: 10,
  participantes: {}
};

app.get('/api/membro/provas/questoes', async (req, res) => {
  try {
    const { nickname = '', cargoAlvo = '', grau = '' } = req.query || {};
    const questoes = gerar10QuestoesVariaveis(`${nickname}:${cargoAlvo}:${grau}:${Date.now()}`);
    const gabaritoDinamico = {};
    questoes.forEach((q) => { gabaritoDinamico[q.chave] = q.correta; });
    return res.json({
      success: true,
      totalQuestoes: questoes.length,
      cargoAlvo,
      grau,
      questoes,
      gabarito: gabaritoDinamico
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Erro ao gerar 10 questões variáveis.' });
  }
});

app.post('/api/admin/prova-semanal/enviar', async (req, res) => {
  try {
    const { corte = 70, regressao = true } = req.body || {};
    const todosUsuarios = typeof User !== "undefined" && User.find ? await User.find({}, "_id nickname cargo status").lean() : [];
    const participantes = {};
    for (const u of todosUsuarios) {
      const nickKey = String(u.nickname || "").trim().toLowerCase();
      if (!nickKey) continue;
      const questoesMembro = gerar10QuestoesVariaveis(nickKey);
      const gabMembro = {};
      questoesMembro.forEach((q) => { gabMembro[q.chave] = q.correta; });
      participantes[nickKey] = {
        nickname: u.nickname,
        cargoInicial: u.cargo || "Privado",
        respondida: false,
        aprovado: null,
        notaPercentual: 0,
        questoes: questoesMembro,
        gabarito: gabMembro
      };
    }
    estadoProvaSemanalAtiva = {
      ativa: true,
      enviadaEm: new Date().toISOString(),
      cortePercentual: Number(corte) || 70,
      regressaoAutomatica: regressao !== false,
      totalQuestoes: 10,
      participantes
    };
    return res.json({
      success: true,
      message: `Prova semanal (10 questões variáveis, corte ${estadoProvaSemanalAtiva.cortePercentual}%) enviada para ${Object.keys(participantes).length} membro(s).`,
      totalMembros: Object.keys(participantes).length,
      totalQuestoes: 10,
      cortePercentual: estadoProvaSemanalAtiva.cortePercentual
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Erro ao enviar prova semanal: ' + err.message });
  }
});

app.post('/api/admin/prova-semanal/encerrar-pendentes', async (req, res) => {
  try {
    const corteMin = Number(estadoProvaSemanalAtiva.cortePercentual || 70);
    let rebaixados = 0;
    const detalhes = [];
    for (const [nickKey, info] of Object.entries(estadoProvaSemanalAtiva.participantes || {})) {
      if (!info.respondida || Number(info.notaPercentual || 0) < corteMin) {
        const novoCargo = calcularCargoRegressao1Nivel(info.cargoInicial);
        if (typeof User !== "undefined" && User.updateOne) {
          await User.updateOne(
            { nickname: new RegExp("^" + nickKey.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$", "i") },
            { $set: { cargo: novoCargo } }
          );
        }
        info.aprovado = false;
        info.cargoFinal = novoCargo;
        rebaixados++;
        detalhes.push({ nickname: info.nickname, de: info.cargoInicial, para: novoCargo });
      }
    }
    estadoProvaSemanalAtiva.ativa = false;
    return res.json({
      success: true,
      message: `Prova semanal encerrada. ${rebaixados} membro(s) com nota abaixo de ${corteMin}% ou pendente(s) regrediram 1 cargo.`,
      rebaixados,
      cortePercentual: corteMin,
      detalhes
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Erro ao encerrar pendentes da prova semanal: ' + err.message });
  }
});

app.post('/api/membro/prova-semanal/submeter', async (req, res) => {
  try {
    const { nickname = "", respostas = {}, gabaritoCliente = null } = req.body || {};
    const nickKey = String(nickname).trim().toLowerCase();
    const part = estadoProvaSemanalAtiva.participantes[nickKey];
    const gab = (part && part.gabarito) || gabaritoCliente || {};
    const chaves = Object.keys(gab);
    const totalQ = chaves.length > 0 ? chaves.length : 10;
    let acertos = 0;
    for (const k of chaves) {
      if (respostas && String(respostas[k] || "").toLowerCase() === String(gab[k] || "").toLowerCase()) {
        acertos++;
      }
    }
    const percentual = Math.round((acertos / totalQ) * 100);
    const corte = Number(estadoProvaSemanalAtiva.cortePercentual || 70);
    const aprovado = percentual >= corte;
    let novoCargo = null;
    if (part) {
      part.respondida = true;
      part.notaPercentual = percentual;
      part.aprovado = aprovado;
      if (!aprovado && estadoProvaSemanalAtiva.regressaoAutomatica) {
        novoCargo = calcularCargoRegressao1Nivel(part.cargoInicial);
        part.cargoFinal = novoCargo;
        if (typeof User !== "undefined" && User.updateOne) {
          await User.updateOne(
            { nickname: new RegExp("^" + nickKey.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$", "i") },
            { $set: { cargo: novoCargo } }
          );
        }
      }
    }
    return res.json({
      success: true,
      aprovado,
      acertos,
      totalQuestoes: totalQ,
      percentual,
      cortePercentual: corte,
      novoCargo,
      message: aprovado
        ? `Aprovado na prova semanal com ${percentual}% (${acertos}/${totalQ}, corte ${corte}%).`
        : `Reprovado na prova semanal com ${percentual}% (${acertos}/${totalQ}, corte ${corte}%).${novoCargo ? " Cargo regredido 1 nível para: " + novoCargo : ""}`
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Erro ao submeter prova semanal: ' + err.message });
  }
});

app.get('/api/membro/prova-semanal/status/:nickname', async (req, res) => {
  try {
    const nickKey = String(req.params.nickname || "").trim().toLowerCase();
    const part = (estadoProvaSemanalAtiva && estadoProvaSemanalAtiva.participantes && estadoProvaSemanalAtiva.participantes[nickKey]) || null;
    return res.json({
      success: true,
      ativa: Boolean(estadoProvaSemanalAtiva && estadoProvaSemanalAtiva.ativa),
      respondida: Boolean(part && part.respondida),
      cortePercentual: (estadoProvaSemanalAtiva && estadoProvaSemanalAtiva.cortePercentual) || 70,
      totalQuestoes: 10
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Erro ao consultar status da prova semanal.' });
  }
});
/* === FIM PROVA_SEMANAL_E_10_QUESTOES_VARIAVEIS === */
