import { useEffect, useMemo, useState } from 'react';
import muscleData from './muscleData.json';

const QUESTIONS = [
  { key: 'origin', label: '① 起始' },
  { key: 'insertion', label: '② 停止' },
  { key: 'innervation', label: '③ 支配神経' }
];

const MUSCLE_GROUPS = [
  { key: 'headNeck', label: '1 頭頚部' },
  { key: 'trunk', label: '2 体幹' },
  { key: 'upperLimb', label: '3 上肢' },
  { key: 'lowerLimb', label: '4 下肢' }
];

const isInGroup = (muscle, groupKey) => {
  const cat = muscle.category || '';
  if (groupKey === 'headNeck') {
    return cat.startsWith('頭頸部');
  }
  if (groupKey === 'trunk') {
    return (
      cat.startsWith('脊柱・背部') ||
      cat.startsWith('胸・腹部') ||
      cat.startsWith('骨盤・会陰')
    );
  }
  if (groupKey === 'upperLimb') {
    return cat.startsWith('上肢');
  }
  if (groupKey === 'lowerLimb') {
    return cat.startsWith('下肢');
  }
  return false;
};

const DAILY_TIME_KEY = 'dailyQuizTime';
const DAILY_DATE_KEY = 'dailyQuizDate';
const DAILY_IDS_KEY = 'dailyQuizIds';
const DAILY_NOTIFY_DATE_KEY = 'dailyQuizNotifyDate';
const RESPONDER_STATS_KEY = 'quizStatsByResponder';
const RESPONDER_LIST_KEY = 'quizResponderList';
const ADMIN_PASSWORD = 'muscle-admin';

const getTodayKey = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const hasReachedScheduledTime = (timeValue) => {
  if (!timeValue) return false;
  const [hour, minute] = timeValue.split(':').map(Number);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return false;
  const now = new Date();
  const scheduled = new Date(now);
  scheduled.setHours(hour, minute, 0, 0);
  return now >= scheduled;
};

const pickRandomMuscles = (count) => {
  const shuffled = [...muscleData].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
};

function GearIcon({ className = 'w-6 h-6' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <path
        d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function App() {
  const [selectedGroup, setSelectedGroup] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState(null);
  const [currentStep, setCurrentStep] = useState(0); // 0: 起始, 1: 停止, 2: 支配神経
  const [options, setOptions] = useState([]);
  const [isCorrect, setIsCorrect] = useState(null);
  const [quizFinished, setQuizFinished] = useState(false);
  const [dailyQuizTime, setDailyQuizTime] = useState('21:00');
  const [dailyQuizDate, setDailyQuizDate] = useState('');
  const [dailyMuscleIds, setDailyMuscleIds] = useState([]);
  const [dailyIndex, setDailyIndex] = useState(0);
  const [isDailyMode, setIsDailyMode] = useState(false);
  const [reviewQuizIds, setReviewQuizIds] = useState([]);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [isReviewMode, setIsReviewMode] = useState(false);
  const [responderNameInput, setResponderNameInput] = useState('');
  const [activeResponder, setActiveResponder] = useState('ゲスト');
  const [responderList, setResponderList] = useState(['ゲスト']);
  const [responderStats, setResponderStats] = useState({});
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [notificationPermission, setNotificationPermission] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  /** 'home' | 'normal' | 'daily' | 'review' */
  const [activeScreen, setActiveScreen] = useState('home');
  const [settingsMenuHovered, setSettingsMenuHovered] = useState(false);
  const filteredMuscles = selectedGroup
    ? muscleData.filter((m) => isInGroup(m, selectedGroup))
    : [];
  const dailyCompletedCount = useMemo(
    () => (isDailyMode ? Math.min(dailyIndex, dailyMuscleIds.length) : 0),
    [dailyIndex, dailyMuscleIds.length, isDailyMode]
  );
  const willCompleteDailySet = isDailyMode && dailyMuscleIds.length > 0 && dailyIndex + 1 >= dailyMuscleIds.length;
  const reviewCompletedCount = useMemo(
    () => (isReviewMode ? Math.min(reviewIndex, reviewQuizIds.length) : 0),
    [reviewIndex, reviewQuizIds.length, isReviewMode]
  );
  const willCompleteReviewSet = isReviewMode && reviewQuizIds.length > 0 && reviewIndex + 1 >= reviewQuizIds.length;
  const activeResponderStats = useMemo(
    () => responderStats[activeResponder] || {},
    [responderStats, activeResponder]
  );
  const reviewCandidatesCount = useMemo(
    () => Object.values(activeResponderStats).filter((stat) => (stat?.wrong || 0) > 0).length,
    [activeResponderStats]
  );
  const responderSummary = useMemo(
    () =>
      responderList.map((name) => {
        const stats = responderStats[name] || {};
        const totals = Object.values(stats).reduce(
          (acc, stat) => {
            acc.correct += stat?.correct || 0;
            acc.wrong += stat?.wrong || 0;
            return acc;
          },
          { correct: 0, wrong: 0 }
        );
        const attempts = totals.correct + totals.wrong;
        const rate = attempts === 0 ? 0 : Math.round((totals.correct / attempts) * 1000) / 10;
        return { name, ...totals, attempts, rate };
      }),
    [responderList, responderStats]
  );

  const updateQuizStats = (muscleId, wasCorrect) => {
    setResponderStats((prev) => {
      const currentResponderStats = prev[activeResponder] || {};
      const currentMuscleStats = currentResponderStats[muscleId] || { correct: 0, wrong: 0 };
      const next = {
        ...prev,
        [activeResponder]: {
          ...currentResponderStats,
          [muscleId]: {
            correct: currentMuscleStats.correct + (wasCorrect ? 1 : 0),
            wrong: currentMuscleStats.wrong + (wasCorrect ? 0 : 1)
          }
        }
      };
      localStorage.setItem(RESPONDER_STATS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const resetSingleQuizState = () => {
    setCurrentStep(0);
    setQuizFinished(false);
    setIsCorrect(null);
    setOptions([]);
  };

  const startMuscleQuiz = (muscle) => {
    setSelectedMuscle(muscle);
    setCurrentStep(0);
    setQuizFinished(false);
    setIsCorrect(null);
    generateOptions(muscle, 0);
  };

  const notifyDailyQuizReady = (today) => {
    if (typeof Notification === 'undefined') return;
    if (Notification.permission !== 'granted') return;

    const lastNotifiedDate = localStorage.getItem(DAILY_NOTIFY_DATE_KEY);
    if (lastNotifiedDate === today) return;

    new Notification('今日の5筋クイズの時間です', {
      body: '本日の5筋セットを作成しました。今すぐチャレンジしましょう。',
      tag: `daily-quiz-${today}`
    });
    localStorage.setItem(DAILY_NOTIFY_DATE_KEY, today);
  };

  const createDailyQuizSet = (shouldNotify = false) => {
    const today = getTodayKey();
    const picked = pickRandomMuscles(5);
    const ids = picked.map((m) => m.id);

    setDailyMuscleIds(ids);
    setDailyQuizDate(today);
    setDailyIndex(0);
    setIsDailyMode(false);

    localStorage.setItem(DAILY_IDS_KEY, JSON.stringify(ids));
    localStorage.setItem(DAILY_DATE_KEY, today);

    if (shouldNotify) {
      notifyDailyQuizReady(today);
    }
  };

  useEffect(() => {
    const savedTime = localStorage.getItem(DAILY_TIME_KEY);
    const savedDate = localStorage.getItem(DAILY_DATE_KEY) || '';
    const savedIdsText = localStorage.getItem(DAILY_IDS_KEY);
    const savedIds = savedIdsText ? JSON.parse(savedIdsText) : [];
    const today = getTodayKey();

    if (savedTime) {
      setDailyQuizTime(savedTime);
    }
    setDailyQuizDate(savedDate);
    setDailyMuscleIds(Array.isArray(savedIds) ? savedIds : []);

    if (savedDate !== today && hasReachedScheduledTime(savedTime || dailyQuizTime)) {
      createDailyQuizSet(true);
    }

    const savedStatsText = localStorage.getItem(RESPONDER_STATS_KEY);
    const savedStats = savedStatsText ? JSON.parse(savedStatsText) : {};
    setResponderStats(savedStats && typeof savedStats === 'object' ? savedStats : {});

    const savedResponderListText = localStorage.getItem(RESPONDER_LIST_KEY);
    const savedResponderList = savedResponderListText ? JSON.parse(savedResponderListText) : ['ゲスト'];
    if (Array.isArray(savedResponderList) && savedResponderList.length > 0) {
      setResponderList(savedResponderList);
      setActiveResponder(savedResponderList[0]);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(DAILY_TIME_KEY, dailyQuizTime);
  }, [dailyQuizTime]);

  useEffect(() => {
    const timer = setInterval(() => {
      const today = getTodayKey();
      if (dailyQuizDate === today) return;
      if (hasReachedScheduledTime(dailyQuizTime)) {
        createDailyQuizSet(true);
      }
    }, 30000);

    return () => clearInterval(timer);
  }, [dailyQuizDate, dailyQuizTime]);

  // 4択の選択肢を生成する関数
  const generateOptions = (muscle, stepIndex) => {
    const currentKey = QUESTIONS[stepIndex].key;
    const correctAnswer = muscle[currentKey];

    // 「近い場所」優先でダミーを作る：
    // 1) 同じ category の中からダミー候補
    // 2) 足りなければ、同じジャンル（selectedGroup）内から補完
    // 3) それでも足りなければ、全体から補完
    const desiredCount = 3;
    const incorrectSet = new Set();

    const addRandomValues = (values) => {
      const shuffled = [...values].sort(() => 0.5 - Math.random());
      for (const v of shuffled) {
        if (incorrectSet.size >= desiredCount) break;
        if (v === correctAnswer) continue;
        incorrectSet.add(v);
      }
    };

    const sameCategoryValues = muscleData
      .filter((m) => m.id !== muscle.id && m.category === muscle.category && m[currentKey] !== correctAnswer)
      .map((m) => m[currentKey]);

    addRandomValues(sameCategoryValues);

    if (incorrectSet.size < desiredCount && selectedGroup) {
      const sameGroupValues = muscleData
        .filter((m) => m.id !== muscle.id && isInGroup(m, selectedGroup) && m[currentKey] !== correctAnswer)
        .map((m) => m[currentKey]);
      addRandomValues(sameGroupValues);
    }

    if (incorrectSet.size < desiredCount) {
      const allValues = muscleData
        .filter((m) => m.id !== muscle.id && m[currentKey] !== correctAnswer)
        .map((m) => m[currentKey]);
      addRandomValues(allValues);
    }

    const incorrectOptions = Array.from(incorrectSet).slice(0, desiredCount);

    // 正解とダミーを混ぜて4択にする
    const combinedOptions = [correctAnswer, ...incorrectOptions].sort(() => 0.5 - Math.random());
    setOptions(combinedOptions);
  };

  // 筋肉が選択されたときの処理
  const handleSelectMuscle = (id) => {
    const muscle = muscleData.find(m => m.id === parseInt(id));
    if (!muscle) {
      return;
    }
    setIsDailyMode(false);
    setIsReviewMode(false);
    startMuscleQuiz(muscle);
  };

  // 選択肢をクリックしたときの処理
  const handleAnswer = (selectedOption) => {
    const currentKey = QUESTIONS[currentStep].key;
    const correctAnswer = selectedMuscle[currentKey];

    if (selectedOption === correctAnswer) {
      updateQuizStats(selectedMuscle.id, true);
      setIsCorrect(true);
      setTimeout(() => {
        setIsCorrect(null);
        if (currentStep < 2) {
          // 次の問題（停止 or 支配神経）へ進む
          const nextStep = currentStep + 1;
          setCurrentStep(nextStep);
          generateOptions(selectedMuscle, nextStep);
        } else {
          // 3問セット完了
          setQuizFinished(true);
        }
      }, 1000); // 1秒後に次の問題へ
    } else {
      updateQuizStats(selectedMuscle.id, false);
      setIsCorrect(false);
    }
  };

  const handleSelectGroup = (groupKey) => {
    setSelectedGroup(groupKey);
    setSelectedMuscle(null);
    resetSingleQuizState();
    setIsDailyMode(false);
    setIsReviewMode(false);
  };

  const handleResetQuiz = () => {
    setSelectedMuscle(null);
    resetSingleQuizState();
    setIsDailyMode(false);
    setIsReviewMode(false);
  };

  const returnToHome = () => {
    setActiveScreen('home');
    setSelectedMuscle(null);
    setSelectedGroup('');
    resetSingleQuizState();
    setIsDailyMode(false);
    setIsReviewMode(false);
    setIsAdminMode(false);
    setAdminPasswordInput('');
    setAdminError('');
    setSettingsMenuHovered(false);
  };

  const handleStartDailyQuiz = () => {
    if (!dailyMuscleIds.length) {
      createDailyQuizSet();
      return;
    }

    const firstMuscle = muscleData.find((m) => m.id === dailyMuscleIds[0]);
    if (!firstMuscle) return;

    setIsDailyMode(true);
    setIsReviewMode(false);
    setDailyIndex(0);
    startMuscleQuiz(firstMuscle);
  };

  const handleNextDailyMuscle = () => {
    const nextIndex = dailyIndex + 1;
    setDailyIndex(nextIndex);
    if (nextIndex >= dailyMuscleIds.length) {
      setSelectedMuscle(null);
      resetSingleQuizState();
      return;
    }

    const nextMuscle = muscleData.find((m) => m.id === dailyMuscleIds[nextIndex]);
    if (!nextMuscle) return;
    startMuscleQuiz(nextMuscle);
  };

  const handleStartReviewQuiz = () => {
    const reviewIds = Object.entries(activeResponderStats)
      .filter(([, stat]) => (stat?.wrong || 0) > 0)
      .sort(([, a], [, b]) => (b.wrong || 0) - (a.wrong || 0))
      .slice(0, 5)
      .map(([id]) => Number(id));

    if (!reviewIds.length) return;

    const firstMuscle = muscleData.find((m) => m.id === reviewIds[0]);
    if (!firstMuscle) return;

    setReviewQuizIds(reviewIds);
    setReviewIndex(0);
    setIsReviewMode(true);
    setIsDailyMode(false);
    startMuscleQuiz(firstMuscle);
  };

  const handleNextReviewMuscle = () => {
    const nextIndex = reviewIndex + 1;
    setReviewIndex(nextIndex);
    if (nextIndex >= reviewQuizIds.length) {
      setSelectedMuscle(null);
      resetSingleQuizState();
      return;
    }

    const nextMuscle = muscleData.find((m) => m.id === reviewQuizIds[nextIndex]);
    if (!nextMuscle) return;
    startMuscleQuiz(nextMuscle);
  };

  const handleAddResponder = () => {
    const trimmed = responderNameInput.trim();
    if (!trimmed) return;
    if (responderList.includes(trimmed)) {
      setActiveResponder(trimmed);
      setResponderNameInput('');
      return;
    }
    const nextList = [...responderList, trimmed];
    setResponderList(nextList);
    setActiveResponder(trimmed);
    setResponderNameInput('');
    localStorage.setItem(RESPONDER_LIST_KEY, JSON.stringify(nextList));
  };

  const handleUnlockAdminMode = () => {
    if (adminPasswordInput === ADMIN_PASSWORD) {
      setIsAdminMode(true);
      setAdminError('');
      setAdminPasswordInput('');
      return;
    }
    setAdminError('パスワードが違います');
  };

  const requestNotificationPermission = async () => {
    if (typeof Notification === 'undefined') {
      setNotificationPermission('unsupported');
      return;
    }

    const result = await Notification.requestPermission();
    setNotificationPermission(result);
  };

  const quizInProgress = selectedMuscle && !quizFinished;
  const quizResultBlock = quizFinished && selectedMuscle && (
    <div className="text-center py-8 rounded-2xl bg-gradient-to-r from-emerald-50 to-sky-50 border border-emerald-100">
      <h2 className="text-3xl font-extrabold text-emerald-600 mb-3">学習完了！</h2>
      <p className="mb-6 text-gray-700">
        {selectedMuscle.nameJa} の起始・停止・支配神経をマスターしました。
      </p>
      {isDailyMode ? (
        willCompleteDailySet ? (
          <div>
            <p className="mb-4 text-emerald-700 font-bold">今日の5筋トレはすべて完了です。</p>
            <button
              type="button"
              onClick={returnToHome}
              className="bg-gradient-to-r from-indigo-500 to-violet-500 text-white px-6 py-3 rounded-xl shadow hover:brightness-110 font-bold transition-all"
            >
              最初に戻る
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleNextDailyMuscle}
            className="bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-6 py-3 rounded-xl shadow hover:brightness-110 font-bold transition-all"
          >
            次の筋肉へ（{dailyCompletedCount + 1}/{dailyMuscleIds.length}）
          </button>
        )
      ) : isReviewMode ? (
        willCompleteReviewSet ? (
          <div>
            <p className="mb-4 text-rose-700 font-bold">復習コースは完了です。</p>
            <button
              type="button"
              onClick={returnToHome}
              className="bg-gradient-to-r from-indigo-500 to-violet-500 text-white px-6 py-3 rounded-xl shadow hover:brightness-110 font-bold transition-all"
            >
              最初に戻る
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleNextReviewMuscle}
            className="bg-gradient-to-r from-rose-500 to-pink-500 text-white px-6 py-3 rounded-xl shadow hover:brightness-110 font-bold transition-all"
          >
            次の復習問題へ（{reviewCompletedCount + 1}/{reviewQuizIds.length}）
          </button>
        )
      ) : (
        <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
          <button
            type="button"
            onClick={returnToHome}
            className="bg-gradient-to-r from-indigo-500 to-violet-500 text-white px-6 py-3 rounded-xl shadow hover:brightness-110 font-bold transition-all"
          >
            最初に戻る
          </button>
          <button
            type="button"
            onClick={handleResetQuiz}
            className="bg-white text-indigo-700 border-2 border-indigo-300 px-6 py-3 rounded-xl shadow hover:bg-indigo-50 font-bold transition-all"
          >
            別の筋肉を選ぶ
          </button>
        </div>
      )}
    </div>
  );

  const quizPlayBlock = quizInProgress && (
    <div>
      <div className="mb-5 h-2 w-full rounded-full bg-indigo-100 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-pink-400 via-violet-500 to-indigo-500 transition-all duration-300"
          style={{ width: `${((currentStep + 1) / 3) * 100}%` }}
        />
      </div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-extrabold text-indigo-800">{selectedMuscle.nameJa}</h2>
        <div className="flex items-center gap-2">
          {isDailyMode && (
            <span className="bg-gradient-to-r from-amber-500 to-orange-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow">
              毎日5筋 {dailyCompletedCount + 1}/{dailyMuscleIds.length}
            </span>
          )}
          {isReviewMode && (
            <span className="bg-gradient-to-r from-rose-500 to-pink-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow">
              復習 {reviewCompletedCount + 1}/{reviewQuizIds.length}
            </span>
          )}
          <span className="bg-gradient-to-r from-indigo-500 to-violet-500 text-white px-4 py-1 rounded-full text-sm font-bold shadow">
            {QUESTIONS[currentStep].label}
          </span>
        </div>
      </div>

      <p className="mb-4 text-lg">
        この筋肉の <span className="font-bold text-rose-500">{QUESTIONS[currentStep].label.split(' ')[1]}</span> はどれですか？
      </p>

      <div className="space-y-3">
        {options.map((option, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleAnswer(option)}
            className="w-full text-left p-4 border-2 border-indigo-100 rounded-2xl bg-white hover:bg-indigo-50 hover:border-indigo-300 hover:scale-[1.01] transition-all duration-150 font-medium shadow-sm"
          >
            {option}
          </button>
        ))}
      </div>

      {isCorrect === true && <p className="mt-4 text-emerald-600 font-extrabold text-center text-2xl">正解！</p>}
      {isCorrect === false && <p className="mt-4 text-rose-500 font-extrabold text-center text-xl">不正解...もう一度選んでください</p>}
    </div>
  );

  const normalSelectBlock = !selectedMuscle && (
    <div className="mb-6 rounded-2xl bg-gradient-to-r from-fuchsia-50 to-cyan-50 p-5 border border-white shadow-sm">
      <label className="block text-sm font-bold text-indigo-700 mb-2">まずジャンルを選択してください</label>
      <select
        className="w-full p-3 mb-4 border-2 border-indigo-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
        onChange={(e) => handleSelectGroup(e.target.value)}
        value={selectedGroup}
      >
        <option value="" disabled>ジャンルを選ぶ...</option>
        {MUSCLE_GROUPS.map((group) => (
          <option key={group.key} value={group.key}>{group.label}</option>
        ))}
      </select>

      <label className="block text-sm font-bold text-indigo-700 mb-2">次に筋肉を選択してください</label>
      <select
        className="w-full p-3 border-2 border-indigo-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
        onChange={(e) => handleSelectMuscle(e.target.value)}
        value=""
        defaultValue=""
        disabled={!selectedGroup}
      >
        <option value="" disabled>{selectedGroup ? '筋肉を選ぶ...' : '先にジャンルを選んでください'}</option>
        {filteredMuscles.map((m) => (
          <option key={m.id} value={m.id}>No.{m.id} {m.nameJa}</option>
        ))}
      </select>
    </div>
  );

  return (
    <>
      <div
        className="fixed top-4 left-4 z-50 flex flex-col items-stretch gap-0"
        onMouseEnter={() => setSettingsMenuHovered(true)}
        onMouseLeave={() => setSettingsMenuHovered(false)}
      >
        <button
          type="button"
          aria-label="設定（回答者・管理者）"
          aria-expanded={settingsMenuHovered}
          className="flex items-center justify-center w-11 h-11 rounded-xl border-2 border-white/80 bg-white/90 text-indigo-600 shadow-md hover:bg-white hover:border-indigo-200 hover:text-indigo-700 transition-colors"
        >
          <GearIcon />
        </button>
        {settingsMenuHovered && (
          <div className="w-[min(calc(100vw-2rem),22rem)] max-h-[min(80vh,calc(100vh-5rem))] overflow-y-auto rounded-2xl border-2 border-indigo-200 bg-white/95 p-4 shadow-xl backdrop-blur">
            <div className="rounded-2xl bg-gradient-to-r from-slate-50 to-indigo-50 p-4 border border-indigo-100 shadow-sm">
              <p className="text-sm font-bold text-indigo-700 mb-2">回答者設定</p>
              <div className="flex flex-col gap-3">
                <select
                  value={activeResponder}
                  onChange={(e) => setActiveResponder(e.target.value)}
                  className="p-2 border-2 border-indigo-200 rounded-lg bg-white w-full"
                >
                  {responderList.map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={responderNameInput}
                  onChange={(e) => setResponderNameInput(e.target.value)}
                  placeholder="新しい回答者名"
                  className="p-2 border-2 border-indigo-200 rounded-lg bg-white w-full"
                />
                <button
                  type="button"
                  onClick={handleAddResponder}
                  className="bg-gradient-to-r from-indigo-500 to-violet-500 text-white px-4 py-2 rounded-xl shadow hover:brightness-110 font-bold transition-all w-full sm:w-auto"
                >
                  回答者を追加
                </button>
              </div>
              <p className="mt-2 text-xs text-indigo-700">現在の回答者: {activeResponder}</p>
            </div>

            <div className="mt-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 p-4 border border-emerald-100 shadow-sm">
              <p className="text-sm font-bold text-emerald-700 mb-2">管理者モード</p>
              {!isAdminMode ? (
                <div className="flex flex-col gap-3">
                  <input
                    type="password"
                    value={adminPasswordInput}
                    onChange={(e) => setAdminPasswordInput(e.target.value)}
                    placeholder="管理者パスワード"
                    className="p-2 border-2 border-emerald-200 rounded-lg bg-white w-full"
                  />
                  <button
                    type="button"
                    onClick={handleUnlockAdminMode}
                    className="bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-4 py-2 rounded-xl shadow hover:brightness-110 font-bold transition-all w-full sm:w-auto"
                  >
                    管理者モードを開く
                  </button>
                  {adminError && <p className="text-xs text-rose-600 font-bold">{adminError}</p>}
                </div>
              ) : (
                <div>
                  <p className="text-xs text-emerald-700 mb-3">回答者ごとの正答率一覧</p>
                  <div className="overflow-x-auto max-w-full">
                    <table className="w-full text-sm bg-white rounded-xl overflow-hidden min-w-[280px]">
                      <thead className="bg-emerald-100 text-emerald-800">
                        <tr>
                          <th className="p-2 text-left">回答者</th>
                          <th className="p-2 text-right">正解</th>
                          <th className="p-2 text-right">不正解</th>
                          <th className="p-2 text-right">回答数</th>
                          <th className="p-2 text-right">正答率</th>
                        </tr>
                      </thead>
                      <tbody>
                        {responderSummary.map((row) => (
                          <tr key={row.name} className="border-t border-emerald-50">
                            <td className="p-2">{row.name}</td>
                            <td className="p-2 text-right">{row.correct}</td>
                            <td className="p-2 text-right">{row.wrong}</td>
                            <td className="p-2 text-right">{row.attempts}</td>
                            <td className="p-2 text-right">{row.rate}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-xs text-emerald-700">管理者パスワード（初期値）: {ADMIN_PASSWORD}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="min-h-screen bg-gradient-to-br from-pink-100 via-sky-100 to-violet-100 p-4 sm:p-8 font-sans text-gray-800">
      <div className="max-w-2xl mx-auto bg-white/90 backdrop-blur border-2 border-white p-6 sm:p-8 rounded-3xl shadow-[0_20px_60px_-20px_rgba(30,41,59,0.35)]">
        <h1 className="text-3xl font-extrabold mb-6 text-center text-indigo-700 tracking-wide">筋肉毎日4択</h1>

        {activeScreen === 'home' && (
          <>
            <p className="text-center text-sm font-bold text-indigo-800 mb-4">モードを選んでください</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2">
              <button
                type="button"
                onClick={() => setActiveScreen('normal')}
                className="text-left rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-fuchsia-50 to-cyan-50 p-4 shadow-sm hover:border-indigo-400 transition-all"
              >
                <span className="block text-base font-extrabold text-indigo-800">通常クイズ</span>
                <span className="mt-1 block text-xs text-indigo-600">ジャンルと筋肉を選んで3ステップ</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveScreen('daily')}
                className="text-left rounded-2xl border-2 border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 p-4 shadow-sm hover:border-amber-400 transition-all"
              >
                <span className="block text-base font-extrabold text-amber-800">毎日5筋トレ</span>
                <span className="mt-1 block text-xs text-amber-700">指定時刻・通知・今日の5筋</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveScreen('review')}
                className="text-left rounded-2xl border-2 border-rose-200 bg-gradient-to-br from-rose-50 to-pink-50 p-4 shadow-sm hover:border-rose-400 transition-all sm:col-span-2"
              >
                <span className="block text-base font-extrabold text-rose-800">復習コース</span>
                <span className="mt-1 block text-xs text-rose-700">誤答が多い筋肉を優先（最大5筋）</span>
              </button>
            </div>
          </>
        )}

        {activeScreen === 'normal' && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <p className="text-lg font-extrabold text-indigo-800">通常クイズ</p>
              {!quizInProgress && !quizFinished && (
                <button
                  type="button"
                  onClick={returnToHome}
                  className="text-sm font-bold text-indigo-600 underline-offset-2 hover:underline self-start sm:self-auto"
                >
                  最初に戻る
                </button>
              )}
            </div>
            {normalSelectBlock}
            {quizPlayBlock}
            {quizResultBlock}
          </>
        )}

        {activeScreen === 'daily' && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <p className="text-lg font-extrabold text-amber-800">毎日5筋トレ</p>
              {!quizInProgress && !quizFinished && (
                <button
                  type="button"
                  onClick={returnToHome}
                  className="text-sm font-bold text-amber-700 underline-offset-2 hover:underline self-start sm:self-auto"
                >
                  最初に戻る
                </button>
              )}
            </div>
            {!quizInProgress && !quizFinished && (
              <div className="mb-6 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 p-5 border border-amber-100 shadow-sm">
                <p className="text-sm font-bold text-amber-700 mb-2">指定時刻に更新・通知</p>
                <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                  <label className="text-sm text-amber-800">
                    出題時刻:
                    <input
                      type="time"
                      value={dailyQuizTime}
                      onChange={(e) => setDailyQuizTime(e.target.value)}
                      className="ml-2 p-2 border-2 border-amber-200 rounded-lg bg-white"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleStartDailyQuiz}
                    className="bg-gradient-to-r from-amber-500 to-orange-500 text-white px-4 py-2 rounded-xl shadow hover:brightness-110 font-bold transition-all"
                  >
                    今日の5筋を開始
                  </button>
                  <button
                    type="button"
                    onClick={requestNotificationPermission}
                    disabled={notificationPermission === 'granted' || notificationPermission === 'unsupported'}
                    className="bg-white text-amber-700 border-2 border-amber-300 px-4 py-2 rounded-xl shadow disabled:opacity-50 disabled:cursor-not-allowed font-bold transition-all"
                  >
                    {notificationPermission === 'granted'
                      ? '通知許可済み'
                      : notificationPermission === 'unsupported'
                        ? '通知非対応'
                        : '通知を許可する'}
                  </button>
                </div>
                <p className="mt-2 text-xs text-amber-700">
                  今日のセット日付: {dailyQuizDate || '未作成'} / 問題数: {dailyMuscleIds.length || 0}
                </p>
                <p className="mt-1 text-xs text-amber-700">
                  通知状態: {notificationPermission}
                </p>
              </div>
            )}
            {quizPlayBlock}
            {quizResultBlock}
          </>
        )}

        {activeScreen === 'review' && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <p className="text-lg font-extrabold text-rose-800">復習コース</p>
              {!quizInProgress && !quizFinished && (
                <button
                  type="button"
                  onClick={returnToHome}
                  className="text-sm font-bold text-rose-700 underline-offset-2 hover:underline self-start sm:self-auto"
                >
                  最初に戻る
                </button>
              )}
            </div>
            {!quizInProgress && !quizFinished && (
              <div className="mb-6 rounded-2xl bg-gradient-to-r from-rose-50 to-pink-50 p-5 border border-rose-100 shadow-sm">
                <p className="text-sm font-bold text-rose-700 mb-2">誤答が多い順（最大5筋）</p>
                <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                  <button
                    type="button"
                    onClick={handleStartReviewQuiz}
                    disabled={reviewCandidatesCount === 0}
                    className="bg-gradient-to-r from-rose-500 to-pink-500 text-white px-4 py-2 rounded-xl shadow hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed font-bold transition-all"
                  >
                    復習コースを開始
                  </button>
                  <p className="text-xs text-rose-700">
                    対象筋肉数: {reviewCandidatesCount}（{activeResponder}）
                  </p>
                </div>
                {reviewCandidatesCount === 0 && (
                  <p className="mt-3 text-xs text-rose-600">
                    まだ誤答の記録がありません。通常クイズなどで解答すると復習対象が増えます。
                  </p>
                )}
              </div>
            )}
            {quizPlayBlock}
            {quizResultBlock}
          </>
        )}
      </div>
    </div>
    </>
  );
}
