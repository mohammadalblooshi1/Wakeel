# Wakeel – AI quiz maker

Live: https://wakeel-ai.netlify.app

Upload slides (PowerPoint or PDF) and Wakeel, an AI teaching agent, turns them into a quiz, an exam or an assignment.

- `public/index.html` – the app (slide reader, results, quiz player, shared quiz links)
- `public/ai-quiz.html` – the ready-made Wakeel AI quiz
- `netlify/functions/generate.mjs` – calls Claude through Netlify AI Gateway (no API key needed)
- `netlify/functions/quiz.mjs` – saves and loads shared quizzes (Netlify Blobs)

Scores are collected with Netlify Forms (`quizscores` and `scores`).
