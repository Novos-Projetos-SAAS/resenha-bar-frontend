# Homologação do estoque — frontend

Usar feat/estoque-homologacao nos dois repositórios; não mesclar na main.

1. Conferir git status e baixar a branch.
2. Node.js 22; npm ci.
3. .env.local com BACKEND_URL=http://127.0.0.1:3333. O backend precisa usar o banco isolado resenha_bar_homologacao, não produção.
4. npm test; npm run build; npm run dev.
5. Acessar http://localhost:3000. Usar as contas fictícias do script preparar-estoque-homologacao.mjs no backend.
6. Seguir o roteiro docs/estoque/homologacao.md no backend.

Conferir também o fluxo de login, permissão, saída, ficha técnica, inventário, filtros, mensagens de erro, recuperação de tentativa após fechar/reabrir, QR e responsividade. Reenvios preservam a chave; não descartar operação de resultado incerto sem conferir o histórico.
A mesma chave protege o servidor; verificações em localStorage não são exclusão mútua distribuída entre janelas/dispositivos. Não use o mesmo operador em dois caixas independentes durante a conferência inicial.
Teste de câmera em dispositivo móvel pode exigir HTTPS; o link do cardápio pode ser usado sem scanner. Não misturar origem localhost e IP LAN na sessão.

Resultado parcial: nove testes unitários independentes (estoque-cadastro, estoque-fichas, estoque-inventario, estoque-reposicao) passaram no Node 22.16.0, após conferência de hashes dos arquivos recuperados do GitHub. Build, suíte completa e execução no navegador ainda pendentes.
