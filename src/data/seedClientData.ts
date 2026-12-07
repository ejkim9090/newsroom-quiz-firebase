import { ASSETS } from '../types';

/**
 * Client-safe seed data.
 * IMPORTANT: Quiz answers and explanations are NEVER stored in client code!
 * They are fetched only by the verified admin from /api/admin/seed-answers when seeding Firestore.
 */

export interface SeedPublicQuiz {
  id: string;
  number: number;
  topic: string;
  question: string;
  options: string[];
  hint: string;
}

export const SEED_PUBLIC_QUIZZES: SeedPublicQuiz[] = [
  {
    id: 'quiz_q1',
    number: 1,
    topic: 'pandas',
    question: '파이썬 pandas 라이브러리에서 행(Row)과 열(Column)로 이루어진 2차원 표 형태의 핵심 자료구조 이름은 무엇일까요?',
    options: ['Series', 'DataFrame', 'Dictionary', 'Tuple'],
    hint: '엑셀의 워크시트처럼 가로·세로 표로 데이터를 정리하는 구조예요.',
  },
  {
    id: 'quiz_q2',
    number: 2,
    topic: '결측치',
    question: 'pandas 데이터프레임 df에서 각 열(Column)마다 비어 있는 값(결측치, NaN)이 몇 개인지 한눈에 세어 보는 코드는?',
    options: ['df.dropna()', 'df.fillna(0)', 'df.isna().sum()', 'df.describe()'],
    hint: '먼저 결측치인지 확인(True/False)한 뒤, 모두 더하는 메서드를 이어 붙여 보세요!',
  },
  {
    id: 'quiz_q3',
    number: 3,
    topic: '표본추출',
    question: '전체 독자를 연령대(10대·20대·30대 등)로 먼저 나눈 뒤, 각 그룹의 비율에 맞춰 설문 대상자를 뽑는 표본추출 방식은?',
    options: [
      '층화 표본추출(Stratified Sampling)',
      '편의 표본추출(Convenience Sampling)',
      '눈덩이 표본추출(Snowball Sampling)',
      '전수 조사(Census)',
    ],
    hint: '모집단을 성격이 비슷한 여러 "층"으로 나누어 골고루 뽑는 방법이에요.',
  },
  {
    id: 'quiz_q4',
    number: 4,
    topic: '이상치',
    question: '우리 반 용돈 조사 결과에 어마어마하게 큰 이상치(Outlier)가 1명 섞여 있을 때, 전체의 중심을 가장 안정적으로 보여 주는 대푯값은?',
    options: ['산술평균(Mean)', '범위(Range)', '중앙값(Median)', '분산(Variance)'],
    hint: '데이터를 작은 순서대로 줄 세웠을 때 딱 한가운데 서 있는 값을 떠올려 보세요.',
  },
  {
    id: 'quiz_q5',
    number: 5,
    topic: 'pandas',
    question: '기사 조회수 데이터에서 "카테고리별 평균 조회수"를 구하기 위해 같은 범주끼리 데이터를 묶어 주는 pandas 메서드는?',
    options: ['sort_values()', 'groupby()', 'rename()', 'reset_index()'],
    hint: '영어 단어 그대로 "무엇을 기준으로 그룹을 짓다"라는 뜻의 메서드예요.',
  },
  {
    id: 'quiz_q6',
    number: 6,
    topic: '정규화',
    question: '데이터 전처리에서 Min-Max 정규화(Normalization)를 적용했을 때 데이터 값에 일어나는 변화로 알맞은 것은?',
    options: [
      '모든 결측치를 자동으로 삭제한다',
      '문자열 데이터를 날짜 형식으로 바꾼다',
      '중복된 행을 하나로 합쳐 준다',
      '0과 1 사이의 범위로 모든 값을 변환한다',
    ],
    hint: '최솟값(Min)은 0으로, 최댓값(Max)은 1로 스케일을 맞추는 기법이에요.',
  },
  {
    id: 'quiz_q7',
    number: 7,
    topic: '상관계수',
    question: '두 변수 사이의 피어슨 상관계수(r)가 -0.85로 계산되었을 때 가장 바르게 해석한 것은?',
    options: [
      '두 변수 사이에 강한 음의 선형 관계가 있다',
      '두 변수 사이에 아무런 관련이 없다',
      '한 변수가 다른 변수의 직접적인 원인이다',
      '계산 오류가 발생했으므로 다시 구해야 한다',
    ],
    hint: '상관계수는 -1부터 +1 사이이며, 부호(-)는 방향을, 절댓값의 크기는 강도를 뜻해요.',
  },
  {
    id: 'quiz_q8',
    number: 8,
    topic: '전처리',
    question: '"서울, 부산, 광주" 같은 범주형 문자열 열을 0과 1로 이루어진 원-핫 인코딩(One-Hot Encoding) 열로 변환해 주는 pandas 함수는?',
    options: ['pd.read_csv()', 'pd.get_dummies()', 'pd.concat()', 'pd.to_datetime()'],
    hint: '통계학에서 0/1로 바꾼 지시 변수를 "더미(dummy) 변수"라고 불러요.',
  },
  {
    id: 'quiz_q9',
    number: 9,
    topic: '모델평가',
    question: '예측 모델이 학습 데이터는 거의 완벽하게 맞히지만, 처음 보는 새로운 평가 데이터에서는 정확도가 크게 떨어지는 현상은?',
    options: ['과소적합(Underfitting)', '정규분포(Normal Distribution)', '과적합(Overfitting)', '표본오차(Sampling Error)'],
    hint: '기출문제의 정답 번호까지 통째로 외워 버려 실전 문제에 약해진 상태를 뜻해요.',
  },
  {
    id: 'quiz_q10',
    number: 10,
    topic: '모델평가',
    question: '데이터가 충분하지 않을 때 모델의 일반화 성능을 안정적으로 평가하기 위해 사용하는 K-겹 교차 검증(K-Fold CV)의 핵심 원리는?',
    options: [
      '데이터에서 가장 큰 값 K개만 골라 테스트한다',
      '결측치가 있는 행을 K번 반복해서 복사한다',
      '그래프를 K가지 색상으로 나누어 시각화한다',
      '데이터를 K개 조각으로 나누어 번갈아 검증하며 일반화 성능을 확인한다',
    ],
    hint: 'K개의 묶음(Fold) 중 하나씩 돌아가며 시험지로 쓰고 평균 점수를 내는 방식이에요.',
  },
];

export const SEED_NOTICE = {
  id: 'post_seed_notice_1',
  category: 'notice' as const,
  title: '[편집국 공지] 편집국 퀴즈 배틀에 오신 수습기자 여러분을 환영합니다!',
  content:
    '매일 수업이 끝나면 따끈따끈한 복습 퀴즈와 오늘의 실습 미션이 편집국에 올라옵니다.\n\n1) 매일 출석 도장을 찍고 새 퀴즈를 풀어 포인트를 모아 보세요.\n2) 틀린 문제는 자동으로 [오답 노트]에 차곡차곡 모이니 부담 갖지 말고 다시 도전해 봐요.\n3) [실습 갤러리]에 오늘 만든 그래프나 코드 캡처를 올리고, 친구들의 멋진 결과물에 따뜻한 이모지 응원을 남겨 주세요!\n\n작은 호기심 하나가 멋진 데이터 기사를 만듭니다. 오늘도 파이팅!',
  topic: '안내',
  linkUrl: '',
  isPinned: true,
};

export const SEED_QUESTIONS = [
  {
    id: 'post_seed_q_1',
    category: 'question' as const,
    title: 'pandas에서 결측치(NaN)를 평균값으로 채울 때 주의할 점이 있을까요?',
    content:
      '오늘 실습에서 df["점수"].fillna(df["점수"].mean())으로 빈칸을 채워 보았는데, 혹시 무조건 평균으로 채우면 안 되는 경우도 있나요? 이상치가 있을 때 어떻게 판단하는지 궁금해요!',
    topic: '결측치',
    linkUrl: '',
    authorUid: 'sample_reporter_1',
    authorNickname: '데이터탐험가',
    authorTeam: 2,
    sampleAnswer: {
      id: 'comment_seed_a_1',
      content:
        '좋은 질문이에요! 데이터에 아주 큰 이상치가 섞여 있으면 평균이 한쪽으로 쏠리기 때문에, 그럴 때는 median()(중앙값)으로 채우는 편이 훨씬 안전하답니다. 먼저 히스토그램이나 boxplot으로 분포를 쓱 확인해 보시면 판단이 쉬워요!',
      authorUid: 'sample_reporter_2',
      authorNickname: '차트장인',
      authorTeam: 4,
    },
  },
  {
    id: 'post_seed_q_2',
    category: 'question' as const,
    title: '층화 표본추출과 단순 무작위 추출은 언제 구분해서 쓰나요?',
    content:
      '학교 학생 만족도 설문을 진행하려고 하는데요. 학년별 인원 차이가 꽤 큰 경우에도 그냥 무작위로 뽑아도 괜찮을지, 아니면 층화 표본추출을 써야 할지 헷갈립니다!',
    topic: '표본추출',
    linkUrl: '',
    authorUid: 'sample_reporter_3',
    authorNickname: '호기심기자',
    authorTeam: 1,
    sampleAnswer: {
      id: 'comment_seed_a_2',
      content:
        '학년별 인원 차이나 의견 차이가 예상될 때는 꼭 층화 표본추출을 추천해요! 단순 무작위로 뽑으면 우연히 특정 학년이 너무 적게 뽑혀서 결과가 치우칠 수 있거든요.',
      authorUid: 'sample_reporter_4',
      authorNickname: '통계마스터',
      authorTeam: 3,
    },
  },
];

export const SEED_PRACTICE_TASK = {
  id: 'task_seed_1',
  title: '오늘의 실습 #1: pandas로 공공데이터 요약표 & 그래프 한 장 완성하기',
  description:
    '수업에서 다룬 CSV 데이터셋을 pandas로 불러와 결측치를 점검한 뒤, 그룹별 요약표나 막대·분포 그래프를 한 장 만들어 캡처해 올려 주세요! 노트북 링크(Colab 등)가 있다면 함께 공유해 주면 친구들에게 큰 도움이 됩니다.',
  topic: 'pandas · 시각화',
  dateLabel: '1회차 실습',
  isActive: true,
};

export const SEED_PRACTICE_SUBMISSIONS = [
  {
    id: 'sub_seed_1',
    taskId: 'task_seed_1',
    authorUid: 'sample_reporter_1',
    authorNickname: '데이터탐험가',
    authorTeam: 2,
    imageDataUrl: ASSETS.samplePracticePandas,
    linkUrl: 'https://pandas.pydata.org/docs/getting_started/intro_tutorials/index.html',
    caption: 'groupby()로 지역별 시장 점유율과 성장률을 요약하고 가로 막대그래프와 표를 나란히 정리해 봤어요!',
    reactionCounts: { like: 4, learned: 3, awesome: 2, helpful: 2, fun: 1 },
    totalReactions: 12,
    rewardedReactionPoints: 12,
    teacherPick: true,
  },
  {
    id: 'sub_seed_2',
    taskId: 'task_seed_1',
    authorUid: 'sample_reporter_2',
    authorNickname: '차트장인',
    authorTeam: 4,
    imageDataUrl: ASSETS.samplePracticeMissing,
    linkUrl: 'https://matplotlib.org/stable/tutorials/index.html',
    caption: '결측치 처리 전후의 데이터 매트릭스와 분포 변화를 한눈에 비교할 수 있도록 시각화해 보았습니다.',
    reactionCounts: { like: 3, learned: 4, awesome: 1, helpful: 3, fun: 0 },
    totalReactions: 11,
    rewardedReactionPoints: 11,
    teacherPick: false,
  },
];
