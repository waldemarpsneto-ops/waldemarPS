# Assistente Infinite Engenharia no WhatsApp

Projeto inicial para uso interno, somente com mensagens de texto. O acesso é limitado aos números em `ALLOWED_NUMBERS`. As respostas são minutas; revise qualquer conclusão técnica antes de usar.

## Como ativar

1. Crie um projeto e uma chave em https://platform.openai.com/api-keys e configure o faturamento da API. A assinatura do ChatGPT não substitui essa chave.
2. Em https://developers.facebook.com/ crie um aplicativo com WhatsApp Business Platform (Cloud API). Use primeiro o número de teste e adicione seu celular como destinatário de teste.
3. Obtenha `WHATSAPP_PHONE_NUMBER_ID`, um token de acesso apropriado para operação e o segredo do aplicativo (`META_APP_SECRET`) no painel da Meta. Configure um número comercial para produção após concluir o teste.
4. Publique esta pasta num servidor Node.js com HTTPS público. Configure as variáveis de `.env.example` como segredos no painel da hospedagem. Não coloque os valores em arquivos compartilhados nem em repositórios públicos. Execute `npm install` e `npm start`. A hospedagem deve manter o processo ativo.
5. No painel da Meta, configure a URL de callback como `https://SEU-DOMINIO/webhook`; informe exatamente o mesmo `WHATSAPP_VERIFY_TOKEN` e assine o campo `messages`. O endereço `https://SEU-DOMINIO/health` deve responder `ok`.
6. Preencha `ALLOWED_NUMBERS` com seu número em formato internacional, somente dígitos, por exemplo `5512999999999`. Envie uma mensagem de teste ao número da Meta. Consulte os logs do serviço em caso de falha.
7. Para operação real, conclua o cadastro e as exigências vigentes do WhatsApp Business no painel da Meta. Verifique limites, modelos de mensagem e preços atuais da Meta e os preços de uso da API da OpenAI antes de liberar outros usuários.

## Limites desta primeira versão

- Responde apenas a texto. Não interpreta fotos, áudios, PDFs nem acessa automaticamente seus arquivos do ChatGPT ou da Biblioteca.
- Cada mensagem é tratada separadamente, sem memória persistente. Para acessar documentos, é preciso acrescentar uma base autorizada e controle de acesso.
- Usa deduplicação temporária em memória; reiniciar o servidor limpa esse registro. Para produção com tráfego, adicione fila e armazenamento persistente.
- O processamento da API pode envolver dados enviados pelo usuário; defina antes quais informações de clientes podem passar por esse fluxo.
- A versão da Graph API foi ajustada à v25.0, exibida pelo painel da Meta em setembro de 2026; confirme a versão ativa antes da implantação.
- O painel da Meta informa que, enquanto o aplicativo não estiver publicado, o webhook recebe apenas eventos de teste do painel, e não mensagens reais dos usuários.

## Implantação preparada para Render

O arquivo `render.yaml` descreve um serviço Node.js no plano Starter, com URL HTTPS pública e verificação de saúde. O plano Starter estava anunciado a US$ 7/mês em setembro de 2026; confirme o preço antes de criar o serviço. O plano gratuito suspende o processo após 15 minutos sem tráfego e pode levar cerca de um minuto para voltar, o que é inadequado para a verificação e entrega confiável de webhooks.

A implantação pelo Render requer o código num repositório Git conectado. O Blueprint solicita os segredos na criação. Nunca adicione esses valores ao repositório ou ao ZIP. O ID do número de teste da Meta já está no `render.yaml`; quando usar um número comercial, substitua-o. O webhook deve ser cadastrado na Meta somente depois de o serviço responder `ok` em `/health` e ecoar o desafio de verificação em `/webhook`.

Para publicar o aplicativo na Meta, providencie uma URL pública de política de privacidade que descreva corretamente o uso das mensagens e números, a transferência à OpenAI e os canais de contato. Essa política deve ser revisada por você antes de publicação. O app Meta ainda não está publicado e o número de teste não equivale ao número comercial definitivo.

Esta versão inclui uma página em `/privacy`. Configure `PRIVACY_CONTACT_EMAIL` com um endereço autorizado para divulgação pública e revise o texto da página antes de cadastrar essa URL na Meta. Sem esse endereço, a página retorna HTTP 503 e não deve ser usada para publicação.
