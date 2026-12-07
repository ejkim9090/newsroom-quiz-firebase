/**
 * Server-only seed quiz answers & explanations.
 * NEVER import this file from src/ (client bundle).
 */

export interface ServerQuizAnswer {
  quizId: string;
  number: number;
  answerIndex: number;
  answerText: string;
  explanation: string;
}

export const SEED_SERVER_ANSWERS: ServerQuizAnswer[] = [
  {
    quizId: 'quiz_q1',
    number: 1,
    answerIndex: 1,
    answerText: 'DataFrame',
    explanation:
      'pandas에서 행(row)과 열(column)로 이루어진 2차원 표 형태 자료구조는 DataFrame이에요. 엑셀 시트를 파이썬 코드로 다룬다고 생각하면 이해가 쏙쏙 됩니다!',
  },
  {
    quizId: 'quiz_q2',
    number: 2,
    answerIndex: 2,
    answerText: 'df.isna().sum()',
    explanation:
      'isna()(또는 isnull())는 결측치 여부를 True/False로 보여 주고, 여기에 sum()을 붙이면 열별 결측치 개수를 한눈에 집계할 수 있어요.',
  },
  {
    quizId: 'quiz_q3',
    number: 3,
    answerIndex: 0,
    answerText: '층화 표본추출(Stratified Sampling)',
    explanation:
      '모집단을 연령대·지역 같은 하위 집단(층)으로 나눈 뒤 각 층의 비율에 맞춰 표본을 뽑는 방법이 층화 표본추출이에요. 소수 집단 의견도 빠짐없이 반영할 수 있답니다!',
  },
  {
    quizId: 'quiz_q4',
    number: 4,
    answerIndex: 2,
    answerText: '중앙값(Median)',
    explanation:
      '평균은 아주 크거나 작은 이상치(Outlier) 하나에 크게 흔들리지만, 중앙값은 순서대로 세웠을 때 한가운데 값이라 이상치의 영향을 훨씬 덜 받아요.',
  },
  {
    quizId: 'quiz_q5',
    number: 5,
    answerIndex: 1,
    answerText: 'groupby()',
    explanation:
      'groupby()는 특정 범주(예: 지역, 팀)별로 데이터를 묶어 평균·합계·개수 등을 한 번에 계산할 때 쓰는 pandas 핵심 메서드예요.',
  },
  {
    quizId: 'quiz_q6',
    number: 6,
    answerIndex: 3,
    answerText: '0과 1 사이의 범위로 모든 값을 변환한다',
    explanation:
      'Min-Max 정규화는 최솟값을 0, 최댓값을 1로 맞추어 서로 단위가 다른 변수(예: 키와 소득)를 같은 눈금 위에서 비교할 수 있게 해 줘요.',
  },
  {
    quizId: 'quiz_q7',
    number: 7,
    answerIndex: 0,
    answerText: '두 변수 사이에 강한 음의 선형 관계가 있다',
    explanation:
      '피어슨 상관계수 r은 -1에서 +1 사이 값을 가지며, -0.85처럼 -1에 가까울수록 한 변수가 커질 때 다른 변수가 작아지는 강한 음의 선형 관계를 뜻해요. 단, 상관관계가 곧 인과관계는 아니라는 점도 꼭 기억하세요!',
  },
  {
    quizId: 'quiz_q8',
    number: 8,
    answerIndex: 1,
    answerText: 'pd.get_dummies()',
    explanation:
      '원-핫 인코딩은 "서울/부산/대구" 같은 범주형 문자를 0과 1로 이루어진 숫자 열로 바꿔 주는 기법이며, pandas에서는 pd.get_dummies()로 간편하게 만들 수 있어요.',
  },
  {
    quizId: 'quiz_q9',
    number: 9,
    answerIndex: 2,
    answerText: '과적합(Overfitting)',
    explanation:
      '학습 데이터의 사소한 잡음까지 외워 버리면 연습 문제는 100점인데 실전 데이터에서는 성적이 뚝 떨어지는 과적합이 발생해요. 규제나 교차 검증으로 예방할 수 있습니다!',
  },
  {
    quizId: 'quiz_q10',
    number: 10,
    answerIndex: 3,
    answerText: '데이터를 K개 조각으로 나누어 번갈아 검증하며 일반화 성능을 확인한다',
    explanation:
      'K-겹 교차 검증(K-Fold Cross Validation)은 데이터를 K등분해 매번 다른 조각을 검증용으로 쓰면서 평균 성능을 재는 방법이에요. 데이터가 많지 않을 때도 든든하게 모델을 평가할 수 있답니다.',
  },
];
