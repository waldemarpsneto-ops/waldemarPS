import express from 'express';
import crypto from 'node:crypto';

const required = ['OPENAI_API_KEY','WHATSAPP_TOKEN','WHATSAPP_PHONE_NUMBER_ID','WHATSAPP_VERIFY_TOKEN','META_APP_SECRET','ALLOWED_NUMBERS'];
for (const key of required) if (!process.env[key]) throw new Error(`Configure ${key}`);
const app = express();
const allowed = new Set(process.env.ALLOWED_NUMBERS.split(',').map(x => x.trim()));
const seen = new Map();
const graphVersion = process.env.GRAPH_API_VERSION || 'v25.0';
const instructions = `Você é o assistente interno da Infinite Engenharia, sob supervisão do Eng. Waldemar Pereira Soares Neto. Responda em português brasileiro, com objetividade e precisão. Ajude a organizar inspeções, manutenção predial, manifestações técnicas e minutas. Distinga fatos demonstrados, inferências e documentos pendentes. Nunca afirme ter examinado fotos, projetos, normas ou documentos que não foram enviados ao assistente. Não invente cláusulas, números de norma, medições, causas definitivas ou responsabilidade. Se faltarem dados, diga quais. Textos técnicos são minutas para revisão do engenheiro responsável. Não divulgue dados de clientes nem envie mensagens a terceiros.`;

app.get('/health', (_req,res) => res.status(200).send('ok'));
app.get('/privacy', (_req,res) => {
  const contact = process.env.PRIVACY_CONTACT_EMAIL;
  if (!contact) return res.status(503).type('text/plain').send('Política de privacidade pendente de revisão e contato.');
  const escape = value => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  res.type('html').send(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Privacidade | Infinite Engenharia</title><style>body{font:1rem/1.6 system-ui,sans-serif;max-width:48rem;margin:2rem auto;padding:0 1rem;color:#182433}h1,h2{line-height:1.25}</style><main><h1>Privacidade do assistente de WhatsApp da Infinite Engenharia</h1><p>O assistente recebe mensagens de texto enviadas ao número de WhatsApp configurado pela Infinite Engenharia. No momento, o acesso é limitado a números previamente autorizados.</p><h2>Dados e finalidade</h2><p>Tratamos o número de telefone, o identificador e o texto da mensagem para verificar o acesso, evitar processamento duplicado e responder à solicitação. O texto é enviado à API da OpenAI para gerar uma resposta e a resposta é transmitida pela plataforma WhatsApp Business da Meta. O projeto não mantém um histórico persistente das conversas; identificadores de mensagens podem permanecer temporariamente na memória do serviço para evitar duplicações. Mensagens de erro operacionais podem ser registradas pela hospedagem.</p><h2>Cuidados</h2><p>Evite enviar dados pessoais de terceiros ou informações confidenciais sem autorização. As respostas técnicas são minutas sujeitas à revisão de profissional responsável. O tratamento pelas plataformas Meta, OpenAI e hospedagem também segue as políticas desses fornecedores.</p><h2>Contato</h2><p>Para dúvidas sobre privacidade ou solicitações relacionadas a seus dados, escreva para <a href="mailto:${escape(contact)}">${escape(contact)}</a>.</p></main></html>`);
});
app.get('/webhook', (req,res) => {
  const q = req.query;
  if (q['hub.mode'] === 'subscribe' && q['hub.verify_token'] === process.env.WHATSAPP_VERIFY_TOKEN) return res.status(200).send(q['hub.challenge']);
  return res.sendStatus(403);
});
app.post('/webhook', express.raw({type:'application/json',limit:'1mb'}), (req,res) => {
  const signature = req.get('x-hub-signature-256') || '';
  const expected = 'sha256=' + crypto.createHmac('sha256',process.env.META_APP_SECRET).update(req.body).digest('hex');
  if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature),Buffer.from(expected))) return res.sendStatus(403);
  let payload;
  try { payload = JSON.parse(req.body.toString('utf8')); } catch { return res.sendStatus(400); }
  res.sendStatus(200);
  for (const entry of payload.entry || []) for (const change of entry.changes || []) for (const msg of change.value?.messages || []) {
    if (!allowed.has(msg.from) || msg.type !== 'text' || seen.has(msg.id)) continue;
    seen.set(msg.id,Date.now());
    if (seen.size > 1000) for (const [id,t] of seen) if (Date.now()-t > 86400000) seen.delete(id);
    handle(msg).catch(err => console.error('Falha ao processar mensagem:',err.message));
  }
});
async function handle(msg) {
  const prompt = msg.text?.body?.slice(0,12000);
  if (!prompt) return;
  const ai = await fetch('https://api.openai.com/v1/responses', {
    method:'POST', headers:{'Authorization':`Bearer ${process.env.OPENAI_API_KEY}`,'Content-Type':'application/json'},
    body:JSON.stringify({model:process.env.OPENAI_MODEL || 'gpt-4.1-mini',instructions,input:prompt,store:false,max_output_tokens:900})
  });
  if (!ai.ok) throw new Error(`OpenAI HTTP ${ai.status}`);
  const result = await ai.json();
  const answer = (result.output || []).flatMap(o => o.content || []).filter(c => c.type === 'output_text').map(c => c.text).join('\n').trim();
  if (!answer) throw new Error('Resposta sem texto');
  const sent = await fetch(`https://graph.facebook.com/${graphVersion}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method:'POST',headers:{'Authorization':`Bearer ${process.env.WHATSAPP_TOKEN}`,'Content-Type':'application/json'},
    body:JSON.stringify({messaging_product:'whatsapp',to:msg.from,type:'text',text:{body:answer.slice(0,4000)},context:{message_id:msg.id}})
  });
  if (!sent.ok) throw new Error(`WhatsApp HTTP ${sent.status}`);
}
app.listen(Number(process.env.PORT || 3000),'0.0.0.0',() => console.log('Assistente pronto'));
