// Trilhas por sequência: cada técnica leva à seguinte (conexão garantida pelo gerador).
export const trilhasSequencia = [
  { id: 'seq-fundamentos', nome: 'Movimentos fundamentais', descricao: 'Rolamentos, quedas e fuga de quadril: a base de tudo.', ids: ['F01', 'F02', 'F11', 'F10', 'F04', 'F03', 'F06', 'F05'] },
  { id: 'seq-guarda-fechada', nome: 'Guarda fechada: armlock → triângulo → omoplata', descricao: 'Encadeamento clássico conforme a defesa do parceiro.', ids: ['G15', 'G02', 'G05', 'G06', 'R15', 'L18'] },
  { id: 'seq-kimura', nome: 'Kimura e raspagem', descricao: 'Se ele defende a kimura, você raspa e ataca de cima.', ids: ['G16', 'G04', 'R13', 'M06', 'M13'] },
  { id: 'seq-saidas-montada', nome: 'Saídas da montada', descricao: 'Fuga de quadril, ponte e as saídas obrigatórias.', ids: ['F03', 'F05', 'S01', 'S02', 'S11', 'S14'] },
  { id: 'seq-saidas-100kg', nome: 'Saídas do 100 kg', descricao: 'Moldura, reposição e virada de quatro com proteção.', ids: ['F12', 'S03', 'S04', 'S09', 'S10'] },
  { id: 'seq-passar-finalizar', nome: 'Passar e finalizar no 100 kg', descricao: 'Da postura na guarda até os ataques laterais.', ids: ['P01', 'P06', 'P17', 'L18', 'L01', 'L03', 'L04'] },
  { id: 'seq-montada-costas', nome: '100 kg → montada → costas', descricao: 'Progressão de posição antes da finalização.', ids: ['L18', 'M01', 'M03', 'M04', 'M07', 'M10', 'M11', 'C06'] },
  { id: 'seq-costas', nome: 'Pegada pelas costas', descricao: 'Do 4 apoios ao controle e às finalizações das costas.', ids: ['C01', 'C15', 'C05', 'C06', 'C07', 'C08', 'C09'] },
  { id: 'seq-guarda-aberta', nome: 'Guarda aberta contra adversário em pé', descricao: 'Distância com os pés e raspagens de guarda aberta.', ids: ['P20', 'R18', 'G24', 'G13', 'G14'] },
  { id: 'seq-meia-guarda-baixo', nome: 'Meia guarda por baixo', descricao: 'Escudo, underhook, raspagens e costas.', ids: ['S12', 'P23', 'R23', 'R17', 'C03', 'C05'] },
  { id: 'seq-meia-guarda-cima', nome: 'Meia guarda por cima', descricao: 'Dominar, soltar a perna e estabilizar.', ids: ['P08', 'P09', 'P10', 'L18', 'L19', 'L15'] },
  { id: 'seq-quedas-chao', nome: 'Da queda ao chão', descricao: 'Ataques às pernas, defesa e continuação no solo.', ids: ['F07', 'Q06', 'Q07', 'Q14', 'Q15', 'Q13'] },
  { id: 'seq-defesa-pescoco', nome: 'Defesas do pescoço', descricao: 'Em pé e no chão: proteção antes da saída.', ids: ['D01', 'D02', 'D13', 'S21', 'S08', 'C12'] },
  { id: 'seq-gola-manga', nome: 'Gola e manga', descricao: 'Pegadas, raspagem e finalizações da guarda aberta.', ids: ['F09', 'R19', 'G13', 'G14', 'R15'] },
  { id: 'seq-joelho-barriga', nome: 'Joelho na barriga', descricao: 'Transição, ataques e a saída do lado de baixo.', ids: ['L19', 'L15', 'L16', 'L17'] },
];

// Trilhas da fase de evolução: cada uma parte de uma técnica da base do exame.
export const trilhasEvolucao = [
  { id: 'evo-de-la-riva', nome: 'Evolução: De La Riva às costas', descricao: 'Do gancho De La Riva do exame ao berimbolo e ao crab ride.', ids: ['R08', 'GM01', 'RA01', 'CA09', 'C05', 'CA07'] },
  { id: 'evo-rdlr', nome: 'Evolução: Reverse De La Riva', descricao: 'Bloquear o corte de joelho e inverter para as costas.', ids: ['P23', 'GM02', 'RA09', 'GM06', 'RA10', 'CA06'] },
  { id: 'evo-pernas', nome: 'Evolução: jogo de pernas', descricao: 'Do single-leg X ao ashi garami e às chaves de perna, com as defesas.', ids: ['GM12', 'GM04', 'PE01', 'PE02', 'PE10', 'PE09', 'PE04'] },
  { id: 'evo-meia-profunda', nome: 'Evolução: meia guarda profunda e lockdown', descricao: 'Da meia guarda funda do exame às raspagens modernas.', ids: ['R12', 'GM08', 'RA06', 'RA12', 'C05'] },
  { id: 'evo-passagem', nome: 'Evolução: passagem moderna', descricao: 'Headquarters, leg weave e smash a partir do leg drag do exame.', ids: ['P13', 'PA05', 'PA11', 'PA12', 'PA10', 'L18'] },
  { id: 'evo-crucifixo', nome: 'Evolução: 4 apoios e crucifixo', descricao: 'Da defesa de 4 apoios ao crucifixo e às finalizações.', ids: ['S09', 'CA01', 'CA02', 'CA05', 'FA10'] },
  { id: 'evo-gravata-frente', nome: 'Evolução: gravata de frente', descricao: 'Da guilhotina contra a baiana à família D’Arce e anaconda.', ids: ['Q12', 'FA01', 'FA02', 'FA08', 'FA07'] },
  { id: 'evo-guarda-fechada', nome: 'Evolução: guarda fechada avançada', descricao: 'Do triângulo do exame à gogoplata, baratoplata e mão de vaca.', ids: ['G05', 'FA11', 'FA06', 'G01', 'FA12'] },
];
// Trilhas sem kimono (No-Gi).
export const trilhasNogi = [
  { id: 'nogi-em-pe', nome: 'No-Gi: da luta de braços às costas', descricao: 'Controle de punho, underhook e arm drag em pé até o mata-leão.', ids: ['NE02', 'NE01', 'NE05', 'NE09', 'NE07', 'C05', 'NC04'] },
  { id: 'nogi-guilhotinas', nome: 'No-Gi: família da guilhotina', descricao: 'Do snap down às guilhotinas e ao que fazer quando defendem.', ids: ['NE03', 'NC07', 'NC06', 'NC05', 'NC09', 'NC08'] },
  { id: 'nogi-guarda-passagem', nome: 'No-Gi: guarda e passagem', descricao: 'Reter a guarda, levantar dela e passar sem pegada na roupa.', ids: ['NC01', 'NE06', 'NC03', 'NC02', 'NC10'] },
  { id: 'nogi-quedas', nome: 'No-Gi: quedas e defesa', descricao: 'Ataques às pernas, whizzer e gravata de frente.', ids: ['NE08', 'NE10', 'Q07', 'Q06', 'NE03', 'NE04'] },
];