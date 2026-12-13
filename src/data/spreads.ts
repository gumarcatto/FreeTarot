export type SpreadLayoutType =
  | 'grid'
  | 'three-cards'
  | 'peladan'
  | 'aphrodite'
  | 'horseshoe'
  | 'celtic-cross'
  | 'mandala';

export interface SpreadPosition {
  index: number;
  label: string;
  hint: string;
  rotated90?: boolean;
}

export interface SpreadPreset {
  id: SpreadLayoutType;
  name: string;
  shortName: string;
  description: string;
  cardCount: number;
  positions: SpreadPosition[];
}

export const CLASSIC_SPREADS: readonly SpreadPreset[] = [
  {
    id: 'three-cards',
    name: 'Três Cartas',
    shortName: '3 Cartas',
    description: 'Leitura clássica de linha temporal ou síntese direta.',
    cardCount: 3,
    positions: [
      { index: 0, label: 'Passado', hint: 'Raiz ou antecedente imediato da questão.' },
      { index: 1, label: 'Presente', hint: 'Energia central e estado atual.' },
      { index: 2, label: 'Futuro', hint: 'Tendência de desdobramento.' },
    ],
  },
  {
    id: 'peladan',
    name: 'Cruz de Peladan',
    shortName: 'Peladan (5)',
    description: 'Método europeu clássico para análise objetiva de decisões e caminhos.',
    cardCount: 5,
    positions: [
      { index: 0, label: '1. Favorável', hint: 'Aspectos positivos e forças a favor.' },
      { index: 1, label: '2. Obstáculo', hint: 'Oposição, bloqueio ou ponto contrário.' },
      { index: 2, label: '3. Caminho', hint: 'Conselho de ação ou eixo dominante.' },
      { index: 3, label: '4. Desfecho', hint: 'Resultado provável da situação.' },
      { index: 4, label: '5. Síntese', hint: 'Essência e chave integradora do jogo.' },
    ],
  },
  {
    id: 'aphrodite',
    name: 'Templo de Afrodite',
    shortName: 'Afrodite (7)',
    description: 'Espelho afetivo entre duas pessoas nos planos mental, emocional e físico.',
    cardCount: 7,
    positions: [
      { index: 0, label: '1. A — Mente', hint: 'O que a Pessoa A pensa sobre a relação.' },
      { index: 1, label: '2. A — Sentimento', hint: 'O que a Pessoa A sente afetivamente.' },
      { index: 2, label: '3. A — Atração', hint: 'Desejo, química e postura prática de A.' },
      { index: 3, label: '4. B — Mente', hint: 'O que a Pessoa B pensa sobre a relação.' },
      { index: 4, label: '5. B — Sentimento', hint: 'O que a Pessoa B sente afetivamente.' },
      { index: 5, label: '6. B — Atração', hint: 'Desejo, química e postura prática de B.' },
      { index: 6, label: '7. Futuro', hint: 'Síntese e tendência do vínculo.' },
    ],
  },
  {
    id: 'horseshoe',
    name: 'Ferradura',
    shortName: 'Ferradura (7)',
    description: 'Panorama evolutivo de sete casas para questões práticas e profissionais.',
    cardCount: 7,
    positions: [
      { index: 0, label: '1. Passado', hint: 'Influências anteriores ainda ativas.' },
      { index: 1, label: '2. Presente', hint: 'Cenário imediato.' },
      { index: 2, label: '3. Oculto', hint: 'Fatores velados ou não percebidos.' },
      { index: 3, label: '4. Obstáculos', hint: 'Desafios a contornar.' },
      { index: 4, label: '5. Ambiente', hint: 'Pessoas e circunstâncias externas.' },
      { index: 5, label: '6. Conselho', hint: 'Postura recomendada.' },
      { index: 6, label: '7. Desfecho', hint: 'Resultado provável.' },
    ],
  },
  {
    id: 'celtic-cross',
    name: 'Cruz Celta',
    shortName: 'Cruz Celta (10)',
    description: 'Tiragem tradicional completa com cruz central e bastão evolutivo.',
    cardCount: 10,
    positions: [
      { index: 0, label: '1. Situação', hint: 'Núcleo da questão no momento.' },
      {
        index: 1,
        label: '2. Desafio',
        hint: 'Força que cruza ou tensiona a situação.',
        rotated90: true,
      },
      { index: 2, label: '3. Base', hint: 'Fundamento inconsciente ou raiz profunda.' },
      { index: 3, label: '4. Passado', hint: 'Fato recente que se afasta.' },
      { index: 4, label: '5. Coroa', hint: 'Ideal consciente ou melhor potencial.' },
      { index: 5, label: '6. Futuro Próximo', hint: 'Movimento imediato à frente.' },
      { index: 6, label: '7. Consulente', hint: 'Postura e estado interno de quem pergunta.' },
      { index: 7, label: '8. Ambiente', hint: 'Influência externa e pessoas ao redor.' },
      { index: 8, label: '9. Esperanças / Medos', hint: 'Expectativas e receios profundos.' },
      { index: 9, label: '10. Desfecho', hint: 'Síntese final da tiragem.' },
    ],
  },
  {
    id: 'mandala',
    name: 'Mandala Astrológica',
    shortName: 'Mandala (13)',
    description: 'Leitura panorâmica das 12 casas astrológicas + síntese central.',
    cardCount: 13,
    positions: [
      { index: 0, label: 'I. Eu / Vitalidade', hint: 'Identidade, postura e energia geral.' },
      { index: 1, label: 'II. Recursos', hint: 'Finanças, ganhos e valores materiais.' },
      { index: 2, label: 'III. Comunicação', hint: 'Diálogos, estudos e rotina próxima.' },
      { index: 3, label: 'IV. Lar / Raízes', hint: 'Casa, família e base emocional.' },
      { index: 4, label: 'V. Criatividade / Prazer', hint: 'Romance, lazer e expressão criativa.' },
      { index: 5, label: 'VI. Rotina / Saúde', hint: 'Trabalho diário, hábitos e bem-estar.' },
      { index: 6, label: 'VII. Parcerias', hint: 'Relacionamentos, sócios e acordos.' },
      { index: 7, label: 'VIII. Transformação', hint: 'Crises, finanças compartilhadas e cortes.' },
      { index: 8, label: 'IX. Expansão', hint: 'Propósito, viagens e estudos superiores.' },
      { index: 9, label: 'X. Carreira', hint: 'Vocação, status e metas públicas.' },
      { index: 10, label: 'XI. Amigos / Projetos', hint: 'Grupos, redes e planos futuros.' },
      { index: 11, label: 'XII. Inconsciente', hint: 'Bastidores, sonhos e encerramentos.' },
      { index: 12, label: 'XIII. Síntese', hint: 'Tônica central integrando todo o ciclo.' },
    ],
  },
];

export const SPREAD_BY_ID: ReadonlyMap<string, SpreadPreset> = new Map(
  CLASSIC_SPREADS.map((spread) => [spread.id, spread]),
);
