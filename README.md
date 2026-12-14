# Desafio de Matemática (quiz ao vivo)

Competição em tempo real: o professor cria uma sala, os alunos entram com um código de 6 dígitos e respondem ao mesmo tempo. A pontuação (500 a 1000 por resposta certa, mais rápido = mais pontos) é calculada no servidor.

## Executar no computador

Precisas do Node.js 18 ou superior. Abre dois terminais.

**Terminal 1: servidor**

    cd server
    npm install
    npm start

**Terminal 2: cliente**

    cd client
    npm install
    npm run dev

Abre `http://localhost:5173`.
- Num separador: **Criar uma sala** (professor).
- Em outros separadores ou telemóveis na mesma rede Wi-Fi (use o endereço "Network" que o Vite mostra): **Entrar numa sala**.

## Publicar

- **Servidor** (precisa de WebSockets, por isso não pode ficar na Vercel): Render, Railway ou Fly.io. Comando de arranque: `npm start`. Define `CLIENT_ORIGIN` com o endereço do site.
- **Cliente**: Vercel (pasta `client`). Define a variável `VITE_SERVER_URL` com o endereço do servidor.

## Editar as perguntas

Em `server/quiz.js`. Cada pergunta tem `text`, 4 `options`, o índice da resposta certa em `correct` e o `time` em segundos. Fórmulas vão entre `$...$` (KaTeX), por exemplo `$\frac{3}{4}$`.

## Limites desta versão

- Os alunos que perdem a ligação saem da sala (sem reconectar).
- As perguntas ficam num ficheiro; ainda não há editor de quizzes nem base de dados.
- O professor que fecha a página encerra a sala.
