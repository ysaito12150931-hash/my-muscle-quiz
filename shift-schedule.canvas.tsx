import {
  Button,
  Callout,
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  Divider,
  Grid,
  H1,
  H2,
  H3,
  IconButton,
  Row,
  Select,
  Spacer,
  Stack,
  Stat,
  Table,
  Text,
  TextInput,
  type TableProps,
  useCanvasState,
  useHostTheme,
} from "cursor/canvas";

type WorkerRow = {
  id: string;
  name: string;
  points: number;
  /** その月の「休み希望」日（1〜31）。カンマ区切りで入力 */
  offDaysInput: string;
};

function daysInMonth(year: number, month1: number): number {
  return new Date(year, month1, 0).getDate();
}

function parseOffDays(s: string, maxDay: number): number[] {
  const parts = s.split(/[,、\s]+/).map((x) => x.trim());
  const out: number[] = [];
  for (const p of parts) {
    if (!p) continue;
    const n = parseInt(p, 10);
    if (!Number.isFinite(n)) continue;
    if (n >= 1 && n <= maxDay && !out.includes(n)) out.push(n);
  }
  return out.sort((a, b) => a - b);
}

function shuffleInPlace<T>(a: T[]): void {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
}

function collectSubsets(
  eligible: number[],
  k: number,
  points: number[],
  minSum: number,
  maxSum: number,
  out: number[][],
): void {
  const cur: number[] = [];
  let sum = 0;
  function walk(start: number) {
    if (cur.length === k) {
      if (sum >= minSum && sum <= maxSum) out.push([...cur]);
      return;
    }
    for (let i = start; i < eligible.length; i++) {
      const w = eligible[i];
      cur.push(w);
      sum += points[w];
      walk(i + 1);
      sum -= points[w];
      cur.pop();
    }
  }
  walk(0);
}

function eligibleForDay(
  dayOfMonth: number,
  workers: WorkerRow[],
  offByWorker: number[][],
  remaining: number[],
): number[] {
  const e: number[] = [];
  for (let i = 0; i < workers.length; i++) {
    if (offByWorker[i].includes(dayOfMonth)) continue;
    if (remaining[i] <= 0) continue;
    e.push(i);
  }
  return e;
}

function solveSchedule(params: {
  year: number;
  month: number;
  workers: WorkerRow[];
  dailyHeadcount: number;
  minPointSum: number;
  maxPointSum: number;
  targetWorkDays: number;
  maxNodes: number;
  maxAttempts: number;
}): { schedule: number[][]; nodes: number } | { error: string } {
  const {
    year,
    month,
    workers,
    dailyHeadcount: K,
    minPointSum,
    maxPointSum,
    targetWorkDays: T,
    maxNodes,
    maxAttempts,
  } = params;

  const M = daysInMonth(year, month);
  const W = workers.length;
  if (W < 1) return { error: "勤務者を1名以上登録してください。" };
  if (K < 1 || K > W) return { error: "1日の出勤者数は1以上、勤務者数以下にしてください。" };
  if (T < 0) return { error: "出勤日数は0以上にしてください。" };
  if (minPointSum > maxPointSum) return { error: "点数の下限は上限以下にしてください。" };

  const points = workers.map((w) => Math.max(0, Math.round(Number(w.points) || 0)));
  if (points.some((p) => p <= 0)) return { error: "勤務者の点数は1以上の整数を推奨します（0のみだと組合せが作れないことがあります）。" };

  const offByWorker = workers.map((w) => parseOffDays(w.offDaysInput, M));

  if (W * T !== K * M) {
    return {
      error: `整合チェック: 勤務者数×出勤日数（${W}×${T}=${W * T}）が、日数×1日の出勤者数（${M}×${K}=${K * M}）と一致しません。どちらかを調整してください。`,
    };
  }

  for (let d = 1; d <= M; d++) {
    let can = 0;
    for (let i = 0; i < W; i++) {
      if (!offByWorker[i].includes(d)) can++;
    }
    if (can < K) {
      return { error: `${d}日は休み希望の重なりなどで、出勤可能な勤務者が${can}名しかおらず、出勤者数${K}名を満たせません。` };
    }
  }

  const pts = points;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const remaining = workers.map(() => T);
    const schedule: number[][] = Array.from({ length: M }, () => []);
    const dayOrder = Array.from({ length: M }, (_, i) => i);
    shuffleInPlace(dayOrder);
    dayOrder.sort((da, db) => {
      const ea = eligibleForDay(da + 1, workers, offByWorker, remaining).length;
      const eb = eligibleForDay(db + 1, workers, offByWorker, remaining).length;
      return ea - eb;
    });

    let nodes = 0;
    let aborted = false;

    function dfs(pos: number): boolean {
      if (pos === M) {
        return remaining.every((r) => r === 0);
      }
      const dayIndex = dayOrder[pos];
      const dom = dayIndex + 1;
      const elig = eligibleForDay(dom, workers, offByWorker, remaining);
      if (elig.length < K) return false;

      const subs: number[][] = [];
      collectSubsets(elig, K, pts, minPointSum, maxPointSum, subs);
      shuffleInPlace(subs);

      for (const subset of subs) {
        if (++nodes > maxNodes) {
          aborted = true;
          return false;
        }
        for (const w of subset) remaining[w]--;
        schedule[dayIndex] = subset;
        if (dfs(pos + 1)) return true;
        schedule[dayIndex] = [];
        for (const w of subset) remaining[w]++;
      }
      return false;
    }

    if (dfs(0) && !aborted) {
      return { schedule, nodes };
    }
  }

  return {
    error:
      "条件を満たすシフトが見つかりませんでした。点数の範囲を広げる、休み希望を減らす、出勤者数・出勤日数のバランスを見直すか、「再生成」を何度か試してください。",
  };
}

/** 2026年2月は28日。4人×14日出勤 = 2人/日×28日 で整合する例 */
const defaultWorkers: WorkerRow[] = [
  { id: "w1", name: "A", points: 2, offDaysInput: "7, 14" },
  { id: "w2", name: "B", points: 2, offDaysInput: "1, 21" },
  { id: "w3", name: "C", points: 3, offDaysInput: "10" },
  { id: "w4", name: "D", points: 3, offDaysInput: "3, 18" },
];

export default function ShiftScheduleCanvas() {
  const theme = useHostTheme();

  const [yearStr, setYearStr] = useCanvasState("year", "2026");
  const [monthStr, setMonthStr] = useCanvasState("month", "2");
  const [workers, setWorkers] = useCanvasState<WorkerRow[]>("workers", defaultWorkers);
  const [dailyHeadcountStr, setDailyHeadcountStr] = useCanvasState("dailyK", "2");
  const [minPtStr, setMinPtStr] = useCanvasState("minPt", "4");
  const [maxPtStr, setMaxPtStr] = useCanvasState("maxPt", "6");
  const [targetDaysStr, setTargetDaysStr] = useCanvasState("targetDays", "14");
  const [schedule, setSchedule] = useCanvasState<number[][] | null>("schedule", null);
  const [lastMessage, setLastMessage] = useCanvasState("lastMsg", "");

  const year = Math.max(2000, Math.min(2100, parseInt(yearStr, 10) || 2026));
  const month = Math.max(1, Math.min(12, parseInt(monthStr, 10) || 1));
  const M = daysInMonth(year, month);

  const wdLabel = ["日", "月", "火", "水", "木", "金", "土"];

  const monthOptions = Array.from({ length: 12 }, (_, i) => ({
    value: String(i + 1),
    label: `${i + 1}月`,
  }));

  const addWorker = () => {
    setWorkers((prev) => [
      ...prev,
      {
        id: `w-${Date.now()}-${prev.length}`,
        name: `勤務者${prev.length + 1}`,
        points: 2,
        offDaysInput: "",
      },
    ]);
  };

  const removeWorker = (id: string) => {
    setWorkers((prev) => (prev.length <= 1 ? prev : prev.filter((w) => w.id !== id)));
  };

  const updateWorker = (id: string, patch: Partial<WorkerRow>) => {
    setWorkers((prev) => prev.map((w) => (w.id === id ? { ...w, ...patch } : w)));
  };

  const runGenerate = () => {
    const K = Math.max(0, parseInt(dailyHeadcountStr, 10) || 0);
    const minPt = parseInt(minPtStr, 10) || 0;
    const maxPt = parseInt(maxPtStr, 10) || 0;
    const T = Math.max(0, parseInt(targetDaysStr, 10) || 0);

    const res = solveSchedule({
      year,
      month,
      workers,
      dailyHeadcount: K,
      minPointSum: minPt,
      maxPointSum: maxPt,
      targetWorkDays: T,
      maxNodes: 400_000,
      maxAttempts: 60,
    });

    if ("error" in res) {
      setSchedule(null);
      setLastMessage(res.error);
      return;
    }

    setSchedule(res.schedule);
    setLastMessage(`割当成功（探索ノード約 ${res.nodes.toLocaleString()}）`);
  };

  const summaryRows: TableProps["rows"] = [];
  const points = workers.map((w) => Math.max(0, Math.round(Number(w.points) || 0)));
  const offByWorker = workers.map((w) => parseOffDays(w.offDaysInput, M));

  if (schedule) {
    for (let d = 0; d < M; d++) {
      const dom = d + 1;
      const wk = schedule[d];
      const names = wk.map((i) => workers[i]?.name ?? "?").join(" / ");
      const sum = wk.reduce((s, i) => s + (points[i] ?? 0), 0);
      const jsDay = new Date(year, month - 1, dom).getDay();
      summaryRows.push([
        `${dom} (${wdLabel[jsDay]})`,
        names,
        String(sum),
      ]);
    }
  }

  const workCountRow: TableProps["rows"][number] = workers.map((w, wi) => {
    let c = 0;
    if (schedule) {
      for (const day of schedule) {
        if (day.includes(wi)) c++;
      }
    }
    return `${c}日`;
  });

  const validationHint = (() => {
    const W = workers.length;
    const K = parseInt(dailyHeadcountStr, 10) || 0;
    const T = parseInt(targetDaysStr, 10) || 0;
    const left = W * T;
    const right = K * M;
    if (!K || !T) return "出勤者数・出勤日数を入力すると整合式を表示します。";
    return `チェック: 勤務者数×出勤日数 = ${W}×${T} = ${left}　|　月の日数×出勤者数/日 = ${M}×${K} = ${right}　→ ${left === right ? "一致" : "不一致（自動生成は失敗します）"}`;
  })();

  return (
    <Stack gap={20} style={{ paddingBottom: 24 }}>
      <H1>月次シフト表</H1>
      <Text tone="secondary" size="small">
        月を選び、勤務者・点数・休み希望日・1日の出勤者数・点数合計の許容範囲・1人あたりの出勤日数を設定し、「シフトを生成」で割当を求めます。
      </Text>

      <Grid columns="1fr 1fr 1fr" gap={16}>
        <Stat value={`${year}年${month}月`} label="対象月" />
        <Stat value={`${M}日`} label="暦日数" />
        <Stat value={String(workers.length)} label="登録勤務者数" />
      </Grid>

      <Card>
        <CardHeader>対象月</CardHeader>
        <CardBody>
          <Row gap={12} align="center" wrap>
            <Text weight="medium">年</Text>
            <TextInput
              type="number"
              value={yearStr}
              onChange={setYearStr}
              style={{ width: 88 }}
            />
            <Text weight="medium">月</Text>
            <Select value={monthStr} onChange={setMonthStr} options={monthOptions} style={{ width: 120 }} />
          </Row>
        </CardBody>
      </Card>

      <H2>条件</H2>
      <Grid columns="1fr 1fr" gap={16}>
        <Card>
          <CardHeader>人数・点数</CardHeader>
          <CardBody>
            <Stack gap={12}>
              <Row gap={8} align="center" wrap>
                <Text style={{ minWidth: 140 }}>1日の出勤者数</Text>
                <TextInput
                  type="number"
                  value={dailyHeadcountStr}
                  onChange={setDailyHeadcountStr}
                  style={{ width: 72 }}
                />
              </Row>
              <Row gap={8} align="center" wrap>
                <Text style={{ minWidth: 140 }}>1日の点数合計（下限）</Text>
                <TextInput type="number" value={minPtStr} onChange={setMinPtStr} style={{ width: 72 }} />
              </Row>
              <Row gap={8} align="center" wrap>
                <Text style={{ minWidth: 140 }}>1日の点数合計（上限）</Text>
                <TextInput type="number" value={maxPtStr} onChange={setMaxPtStr} style={{ width: 72 }} />
              </Row>
              <Row gap={8} align="center" wrap>
                <Text style={{ minWidth: 140 }}>1人あたり出勤日数</Text>
                <TextInput
                  type="number"
                  value={targetDaysStr}
                  onChange={setTargetDaysStr}
                  style={{ width: 72 }}
                />
              </Row>
              <Text tone="secondary" size="small">
                {validationHint}
              </Text>
            </Stack>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>操作</CardHeader>
          <CardBody>
            <Stack gap={12}>
              <Text tone="secondary" size="small">
                休み希望にチェックした日はその勤務者を出勤に入れません。全員の出勤日数の合計が「日数×1日の出勤者数」と一致している必要があります。
              </Text>
              <Row gap={8} align="center">
                <Button variant="primary" onClick={runGenerate}>
                  シフトを生成
                </Button>
                <Button variant="ghost" onClick={() => setSchedule(null)}>
                  結果をクリア
                </Button>
              </Row>
            </Stack>
          </CardBody>
        </Card>
      </Grid>

      {lastMessage ? (
        <Callout tone={schedule ? "success" : "warning"} title="生成結果">
          {lastMessage}
        </Callout>
      ) : null}

      <H2>勤務者（点数・休み希望）</H2>
      <Row gap={8} align="center">
        <Button variant="secondary" onClick={addWorker}>
          勤務者を追加
        </Button>
        <Spacer />
      </Row>

      <Table
        headers={["名前", "点数", "休み希望日（1〜31、カンマ区切り）", ""]}
        columnAlign={["left", "right", "left", "center"]}
        striped
        rows={workers.map((w) => [
          <TextInput
            key={`n-${w.id}`}
            value={w.name}
            onChange={(v) => updateWorker(w.id, { name: v })}
            style={{ minWidth: 100 }}
          />,
          <TextInput
            key={`p-${w.id}`}
            type="number"
            value={String(w.points)}
            onChange={(v) => updateWorker(w.id, { points: parseInt(v, 10) || 0 })}
            style={{ width: 64 }}
          />,
          <TextInput
            key={`o-${w.id}`}
            value={w.offDaysInput}
            onChange={(v) => updateWorker(w.id, { offDaysInput: v })}
            placeholder="例: 5, 12, 20"
            style={{ minWidth: 160 }}
          />,
          <IconButton
            key={`x-${w.id}`}
            title="この勤務者を削除"
            variant="default"
            size="sm"
            disabled={workers.length <= 1}
            onClick={() => removeWorker(w.id)}
          >
            <svg width={10} height={10} viewBox="0 0 10 10" fill="none" aria-hidden>
              <path d="M1 1L9 9M9 1L1 9" stroke="currentColor" strokeWidth={1.2} />
            </svg>
          </IconButton>,
        ])}
      />

      <H3>休み希望（カレンダー）</H3>
      <Text tone="secondary" size="small">
        {M}日まで有効。チェックした日は出勤に選ばれません。
      </Text>

      <div
        style={{
          overflowX: "auto",
          border: `1px solid ${theme.stroke.tertiary}`,
          borderRadius: 6,
          padding: 12,
          background: theme.bg.editor,
        }}
      >
        <table style={{ borderCollapse: "collapse", fontSize: 12, color: theme.text.primary }}>
          <thead>
            <tr>
              <th
                style={{
                  textAlign: "left",
                  padding: "4px 8px",
                  borderBottom: `1px solid ${theme.stroke.secondary}`,
                  position: "sticky",
                  left: 0,
                  background: theme.bg.editor,
                }}
              >
                勤務者
              </th>
              {Array.from({ length: M }, (_, i) => {
                const dom = i + 1;
                const jsDay = new Date(year, month - 1, dom).getDay();
                const sat = jsDay === 6;
                const sun = jsDay === 0;
                return (
                  <th
                    key={dom}
                    style={{
                      padding: "4px 2px",
                      borderBottom: `1px solid ${theme.stroke.secondary}`,
                      fontWeight: 500,
                      minWidth: 22,
                      color: sun ? theme.text.link : sat ? theme.text.secondary : theme.text.primary,
                    }}
                  >
                    {dom}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {workers.map((w, wi) => (
              <tr key={w.id}>
                <td
                  style={{
                    padding: "4px 8px",
                    borderBottom: `1px solid ${theme.stroke.tertiary}`,
                    whiteSpace: "nowrap",
                    position: "sticky",
                    left: 0,
                    background: theme.bg.editor,
                  }}
                >
                  <Text size="small" weight="medium">
                    {w.name}
                  </Text>
                </td>
                {Array.from({ length: M }, (_, di) => {
                  const dom = di + 1;
                  const on = offByWorker[wi].includes(dom);
                  return (
                    <td
                      key={dom}
                      style={{
                        textAlign: "center",
                        borderBottom: `1px solid ${theme.stroke.tertiary}`,
                        padding: 2,
                      }}
                    >
                      <Checkbox
                        checked={on}
                        onChange={(checked) => {
                          const set = new Set(offByWorker[wi]);
                          if (checked) set.add(dom);
                          else set.delete(dom);
                          updateWorker(w.id, {
                            offDaysInput: [...set].sort((a, b) => a - b).join(", "),
                          });
                        }}
                        style={{ margin: 0 }}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {schedule ? (
        <>
          <Divider />
          <H2>生成されたシフト</H2>
          <Table
            headers={["日", "出勤者", "点数合計"]}
            columnAlign={["left", "left", "right"]}
            striped
            stickyHeader
            rows={summaryRows}
          />

          <H3>勤務者ごとの出勤日数</H3>
          <div style={{ overflowX: "auto" }}>
            <Table
              headers={workers.map((w) => w.name)}
              rows={[workCountRow]}
              columnAlign={workers.map(() => "center" as const)}
            />
          </div>
        </>
      ) : null}
    </Stack>
  );
}
