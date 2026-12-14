// Cada pergunta: text, options (4), correct (índice 0-3), time (segundos).
// Fórmulas entre $...$ são mostradas com KaTeX.
export const sampleQuiz = {
  title: "Matemática 4ª classe",
  questions: [
    {
      text: "Quanto é 8 × 7?",
      options: ["54", "56", "48", "63"],
      correct: 1,
      time: 15,
    },
    {
      text: "Quanto é 348 + 275?",
      options: ["523", "613", "623", "633"],
      correct: 2,
      time: 25,
    },
    {
      text: "Quanto é 1 000 − 456?",
      options: ["544", "554", "644", "456"],
      correct: 0,
      time: 25,
    },
    {
      text: "Quanto é 144 ÷ 12?",
      options: ["10", "11", "14", "12"],
      correct: 3,
      time: 20,
    },
    {
      text: "No número 5 389, qual é o valor do algarismo 3?",
      options: ["3", "30", "300", "3 000"],
      correct: 2,
      time: 20,
    },
    {
      text: String.raw`Quanto é $\frac{1}{4}$ de 20?`,
      options: ["4", "5", "10", "16"],
      correct: 1,
      time: 20,
    },
    {
      text: "Um retângulo tem 8 cm de comprimento e 5 cm de largura. Qual é o seu perímetro?",
      options: ["13 cm", "30 cm", "40 cm", "26 cm"],
      correct: 3,
      time: 30,
    },
    {
      text: "Um quadrado tem 6 cm de lado. Qual é a sua área?",
      options: ["36 cm²", "24 cm²", "12 cm²", "30 cm²"],
      correct: 0,
      time: 30,
    },
    {
      text: "Que número representa o número romano XIV?",
      options: ["16", "14", "15", "24"],
      correct: 1,
      time: 20,
    },
    {
      text: "A Ana tem 45 laranjas e reparte-as por 5 cestos, em partes iguais. Quantas laranjas ficam em cada cesto?",
      options: ["9", "8", "10", "7"],
      correct: 0,
      time: 30,
    },
  ],
};