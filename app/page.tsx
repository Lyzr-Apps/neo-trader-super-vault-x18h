'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import type { AIAgentResponse } from '@/lib/aiAgent'
import {
  listSchedules,
  getScheduleLogs,
  pauseSchedule,
  resumeSchedule,
  triggerScheduleNow,
  cronToHuman,
} from '@/lib/scheduler'
import type { Schedule, ExecutionLog } from '@/lib/scheduler'

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Slider } from '@/components/ui/slider'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { Checkbox } from '@/components/ui/checkbox'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import {
  AreaChart, Area,
  XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip as RTooltip,
} from 'recharts'

import {
  RiDashboardLine,
  RiSignalWifiLine,
  RiStockLine,
  RiFileListLine,
  RiBarChartGroupedLine,
  RiSettings3Line,
  RiNotification3Line,
  RiArrowUpLine,
  RiArrowDownLine,
  RiRefreshLine,
  RiPlayLine,
  RiPauseLine,
  RiTimerLine,
  RiAlertLine,
  RiCheckLine,
  RiCloseLine,
  RiFilterLine,
  RiArrowRightLine,
  RiFlashlightLine,
  RiLineChartLine,
  RiPercentLine,
  RiShieldLine,
  RiHistoryLine,
  RiCalendarLine,
  RiLoader4Line,
  RiInformationLine,
  RiErrorWarningLine,
  RiCheckboxCircleLine,
  RiFundsLine,
  RiExchangeDollarLine,
  RiMenuFoldLine,
  RiMenuUnfoldLine,
  RiDatabase2Line,
} from 'react-icons/ri'

// ──────────────────────────────────────────────────
// CONSTANTS
// ──────────────────────────────────────────────────

const AGENT_IDS = {
  researchCoordinator: '699ab108e0f4d17f2c6aeead',
  technicalAnalysis: '699ab0bf07441b9b9ccdfd95',
  sentimentAnalysis: '699ab0bfadf9a88c8206a7ca',
  greeksAnalysis: '699ab0bf07441b9b9ccdfd97',
  orderExecution: '699ab10967b05aafe12848dd',
  positionMonitor: '699ab109475732710b060c64',
  tradeAnalytics: '699ab109f2add1de83c4921d',
  alertDispatcher: '699ab1096b741ba976f4aa52',
} as const

const NAV_ITEMS = [
  { id: 'dashboard' as const, label: 'Dashboard', icon: RiDashboardLine },
  { id: 'signals' as const, label: 'Signals', icon: RiSignalWifiLine },
  { id: 'positions' as const, label: 'Positions', icon: RiStockLine },
  { id: 'analytics' as const, label: 'Analytics', icon: RiBarChartGroupedLine },
  { id: 'settings' as const, label: 'Settings', icon: RiSettings3Line },
]

type NavId = 'dashboard' | 'signals' | 'positions' | 'analytics' | 'settings'

// ──────────────────────────────────────────────────
// TYPES
// ──────────────────────────────────────────────────

interface Signal {
  id: string
  index: string
  direction: string
  confidence_score: number
  technical_score: number
  sentiment_score: number
  greeks_score: number
  instrument: string
  position_size_pct: string
  entry_range: string
  stop_loss: string
  target_1: string
  target_2: string
  risk_reward_ratio: string
  analysis_narrative: string
  timestamp: string
  status: 'Pending' | 'Executed' | 'Expired'
}

interface Position {
  instrument: string
  qty: string
  entry_price: string
  ltp: string
  unrealized_pnl: string
  pnl_pct: string
  sl_level: string
  trailing_sl: string
  target: string
  status: string
  exit_reason: string
  time_in_trade: string
}

interface Order {
  order_id: string
  signal_id: string
  instrument: string
  direction: string
  order_type: string
  quantity: string
  price: string
  stop_loss: string
  target: string
  status: string
  message: string
  timestamp: string
}

interface AlertItem {
  id: string
  type: string
  severity: string
  title: string
  message: string
  timestamp: string
  action_required: string
}

interface AnalyticsData {
  total_pnl: string
  win_rate: string
  avg_win: string
  avg_loss: string
  profit_factor: string
  max_drawdown: string
  sharpe_ratio: string
  total_trades: string
  equity_curve: string
  strategy_breakdown: string
  monthly_performance: string
  improvement_suggestions: string
  best_trades: string
  worst_trades: string
}

interface SettingsState {
  technicalWeight: number
  sentimentWeight: number
  greeksWeight: number
  enabledIndices: string[]
  positionSizePct: number
  portfolioStopLossPct: number
  trailingSLType: string
  maxConcurrentPositions: number
  alertSignals: boolean
  alertFills: boolean
  alertExits: boolean
  alertRiskBreaches: boolean
  alertErrors: boolean
}

// ──────────────────────────────────────────────────
// UTILITIES
// ──────────────────────────────────────────────────

function safeParseJSON(value: unknown): unknown {
  if (typeof value === 'string') {
    try { return JSON.parse(value) } catch { return value }
  }
  return value
}

function isMarketOpen(): boolean {
  const now = new Date()
  const istOffset = 5.5 * 60 * 60 * 1000
  const ist = new Date(now.getTime() + istOffset + now.getTimezoneOffset() * 60 * 1000)
  const day = ist.getDay()
  if (day === 0 || day === 6) return false
  const totalMins = ist.getHours() * 60 + ist.getMinutes()
  return totalMins >= 555 && totalMins <= 930
}

function getISTTime(): string {
  const now = new Date()
  const istOffset = 5.5 * 60 * 60 * 1000
  const ist = new Date(now.getTime() + istOffset + now.getTimezoneOffset() * 60 * 1000)
  return ist.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
}

function formatPnL(val: string | number): { text: string; isPositive: boolean } {
  const num = typeof val === 'string' ? parseFloat(val.replace(/[^0-9.-]/g, '')) : val
  if (isNaN(num)) return { text: String(val), isPositive: true }
  return { text: `${num >= 0 ? '+' : ''}${num.toLocaleString('en-IN')}`, isPositive: num >= 0 }
}

function genId(): string {
  return Math.random().toString(36).substring(2, 11)
}

// ──────────────────────────────────────────────────
// SMALL COMPONENTS
// ──────────────────────────────────────────────────

function Spin() {
  return <RiLoader4Line className="animate-spin text-primary text-lg" />
}

function StatCard({ label, value, icon: Icon, color, sub }: {
  label: string; value: string; icon: React.ComponentType<{ className?: string }>; color?: string; sub?: string
}) {
  return (
    <Card className="bg-card border-border rounded-sm">
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
            <p className={`text-2xl font-semibold font-mono leading-tight ${color || 'text-foreground'}`}>{value}</p>
            {sub && <p className="text-[10px] text-muted-foreground mt-1">{sub}</p>}
          </div>
          <div className="w-8 h-8 rounded-sm bg-secondary flex items-center justify-center">
            <Icon className="text-base text-muted-foreground" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function ConfBadge({ score }: { score: number }) {
  const n = typeof score === 'number' ? score : parseFloat(String(score)) || 0
  const cls = n >= 80 ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
    : n >= 65 ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
    : 'bg-red-500/20 text-red-400 border-red-500/30'
  return <Badge className={`${cls} rounded-sm text-[10px]`}>{n}</Badge>
}

function DirBadge({ direction }: { direction: string }) {
  const d = (direction || '').toUpperCase()
  if (d === 'LONG' || d === 'BUY' || d === 'BULLISH')
    return <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 rounded-sm text-[10px] gap-0.5"><RiArrowUpLine className="text-[10px]" />{d}</Badge>
  if (d === 'SHORT' || d === 'SELL' || d === 'BEARISH')
    return <Badge className="bg-red-500/20 text-red-400 border-red-500/30 rounded-sm text-[10px] gap-0.5"><RiArrowDownLine className="text-[10px]" />{d}</Badge>
  return <Badge className="bg-secondary text-muted-foreground rounded-sm text-[10px]">{d || 'NEUTRAL'}</Badge>
}

function StatusBadge({ status }: { status: string }) {
  const s = (status || '').toUpperCase()
  if (s === 'PENDING') return <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 rounded-sm text-[10px]">Pending</Badge>
  if (['EXECUTED','CONFIRMED','PLACED'].includes(s)) return <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 rounded-sm text-[10px]">{status}</Badge>
  if (['REJECTED','EXPIRED','FAILED'].includes(s)) return <Badge className="bg-red-500/20 text-red-400 border-red-500/30 rounded-sm text-[10px]">{status}</Badge>
  return <Badge className="bg-secondary text-muted-foreground rounded-sm text-[10px]">{status}</Badge>
}

function LoadBlock({ rows = 3 }: { rows?: number }) {
  return <div className="space-y-3 p-4">{Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-4 w-full bg-secondary" />)}</div>
}

// ──────────────────────────────────────────────────
// DASHBOARD SCREEN
// ──────────────────────────────────────────────────

function DashboardScreen({ signals, positions, orders, alerts, onRunResearch, researchLoading, portfolioPnL, onNavigate }: {
  signals: Signal[]; positions: Position[]; orders: Order[]; alerts: AlertItem[]
  onRunResearch: () => void; researchLoading: boolean; portfolioPnL: string; onNavigate: (id: NavId) => void
}) {
  const open = Array.isArray(positions) ? positions.filter(p => (p.status || '').toUpperCase() === 'OPEN') : []
  const pnl = formatPnL(portfolioPnL)
  const wr = orders.length > 0
    ? Math.round((orders.filter(o => ['CONFIRMED','PLACED'].includes((o.status || '').toUpperCase())).length / orders.length) * 100) : 0

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard label="Total P&L" value={pnl.text} icon={RiExchangeDollarLine} color={pnl.isPositive ? 'text-emerald-400' : 'text-red-400'} />
        <StatCard label="Open Positions" value={String(open.length)} icon={RiStockLine} />
        <StatCard label="Today's Trades" value={String(orders.length)} icon={RiFileListLine} />
        <StatCard label="Win Rate" value={`${wr}%`} icon={RiPercentLine} color={wr >= 50 ? 'text-emerald-400' : 'text-red-400'} />
        <StatCard label="Risk Level" value={open.length > 5 ? 'HIGH' : open.length > 2 ? 'MEDIUM' : 'LOW'} icon={RiShieldLine}
          color={open.length > 5 ? 'text-red-400' : open.length > 2 ? 'text-amber-400' : 'text-emerald-400'} />
      </div>

      <div className="flex items-center gap-3">
        <Button onClick={onRunResearch} disabled={researchLoading} className="bg-primary hover:bg-primary/90 rounded-sm gap-2">
          {researchLoading ? <Spin /> : <RiFlashlightLine />}
          {researchLoading ? 'Running Analysis...' : 'Run Research Now'}
        </Button>
        {researchLoading && <span className="text-xs text-muted-foreground">Dispatching multi-factor analysis...</span>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-card border-border rounded-sm">
          <CardHeader className="pb-2 px-4 pt-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Active Positions</CardTitle>
              <button onClick={() => onNavigate('positions')} className="text-[10px] text-primary hover:underline flex items-center gap-0.5">View All <RiArrowRightLine /></button>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-3">
            {open.length === 0 ? <p className="text-xs text-muted-foreground py-6 text-center">No open positions</p> : (
              <Table>
                <TableHeader><TableRow className="border-border hover:bg-transparent">
                  <TableHead className="text-[10px] text-muted-foreground h-8">Instrument</TableHead>
                  <TableHead className="text-[10px] text-muted-foreground h-8">Entry</TableHead>
                  <TableHead className="text-[10px] text-muted-foreground h-8">LTP</TableHead>
                  <TableHead className="text-[10px] text-muted-foreground h-8">P&L</TableHead>
                  <TableHead className="text-[10px] text-muted-foreground h-8">SL</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {open.slice(0, 5).map((p, i) => {
                    const pp = formatPnL(p.unrealized_pnl)
                    return (
                      <TableRow key={i} className="border-border">
                        <TableCell className="text-xs font-mono py-1.5">{p.instrument}</TableCell>
                        <TableCell className="text-xs font-mono py-1.5">{p.entry_price}</TableCell>
                        <TableCell className="text-xs font-mono py-1.5">{p.ltp}</TableCell>
                        <TableCell className={`text-xs font-mono py-1.5 ${pp.isPositive ? 'text-emerald-400' : 'text-red-400'}`}>{pp.text}</TableCell>
                        <TableCell className="text-xs font-mono py-1.5">{p.sl_level}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card border-border rounded-sm">
          <CardHeader className="pb-2 px-4 pt-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Recent Signals</CardTitle>
              <button onClick={() => onNavigate('signals')} className="text-[10px] text-primary hover:underline flex items-center gap-0.5">View All <RiArrowRightLine /></button>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-3">
            {signals.length === 0 ? <p className="text-xs text-muted-foreground py-6 text-center">No signals yet. Run research to generate signals.</p> : (
              <div className="space-y-2">
                {signals.slice(0, 5).map(s => (
                  <div key={s.id} className="flex items-center justify-between p-2 rounded-sm bg-secondary/30 border border-border">
                    <div className="flex items-center gap-2">
                      <DirBadge direction={s.direction} />
                      <div><p className="text-xs font-medium">{s.index}</p><p className="text-[9px] text-muted-foreground">{s.instrument}</p></div>
                    </div>
                    <div className="flex items-center gap-2">
                      <ConfBadge score={s.confidence_score} />
                      <StatusBadge status={s.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="bg-card border-border rounded-sm">
        <CardHeader className="pb-2 px-4 pt-3">
          <CardTitle className="text-sm font-medium flex items-center gap-2"><RiAlertLine className="text-primary" /> Recent Alerts</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-3">
          {alerts.length === 0 ? <p className="text-xs text-muted-foreground text-center py-3">No alerts</p> : (
            <div className="space-y-1">
              {alerts.slice(0, 4).map((a, i) => (
                <div key={a.id || i} className="flex items-center gap-3 py-1.5 border-b border-border last:border-0">
                  <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${a.severity === 'CRITICAL' ? 'bg-red-400' : a.severity === 'HIGH' ? 'bg-amber-400' : a.severity === 'MEDIUM' ? 'bg-primary' : 'bg-muted-foreground'}`} />
                  <p className="text-xs text-muted-foreground flex-1 truncate">{a.title || a.message}</p>
                  <span className="text-[9px] text-muted-foreground flex-shrink-0">{a.timestamp}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ──────────────────────────────────────────────────
// SIGNALS SCREEN
// ──────────────────────────────────────────────────

function SignalsScreen({ signals, onExecuteSignal, executeLoading }: {
  signals: Signal[]; onExecuteSignal: (s: Signal) => void; executeLoading: boolean
}) {
  const [filterIndex, setFilterIndex] = useState('all')
  const [filterStatus, setFilterStatus] = useState('all')
  const [minConf, setMinConf] = useState(0)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<Signal | null>(null)

  const filtered = signals.filter(s => {
    if (filterIndex !== 'all' && s.index !== filterIndex) return false
    if (filterStatus !== 'all' && s.status !== filterStatus) return false
    if (s.confidence_score < minConf) return false
    return true
  })
  const indices = [...new Set(signals.map(s => s.index))].filter(Boolean)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Trade Signals</h2>
        <Badge className="bg-secondary text-muted-foreground rounded-sm">{signals.length} Total</Badge>
      </div>

      <Card className="bg-card border-border rounded-sm">
        <CardContent className="p-3">
          <div className="flex flex-wrap items-center gap-3">
            <RiFilterLine className="text-muted-foreground" />
            <Select value={filterIndex} onValueChange={setFilterIndex}>
              <SelectTrigger className="w-32 h-8 text-xs rounded-sm bg-secondary border-border"><SelectValue placeholder="All Indices" /></SelectTrigger>
              <SelectContent className="bg-popover border-border rounded-sm">
                <SelectItem value="all">All Indices</SelectItem>
                {indices.map(idx => <SelectItem key={idx} value={idx}>{idx}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-28 h-8 text-xs rounded-sm bg-secondary border-border"><SelectValue placeholder="All Status" /></SelectTrigger>
              <SelectContent className="bg-popover border-border rounded-sm">
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="Pending">Pending</SelectItem>
                <SelectItem value="Executed">Executed</SelectItem>
                <SelectItem value="Expired">Expired</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2">
              <Label className="text-[10px] text-muted-foreground">Min Conf:</Label>
              <span className="text-xs font-mono text-primary w-6">{minConf}</span>
              <Slider value={[minConf]} onValueChange={([v]) => setMinConf(v)} max={100} step={5} className="w-28" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border-border rounded-sm">
        <CardContent className="p-0">
          {filtered.length === 0 ? <p className="text-xs text-muted-foreground text-center py-8">No signals match filters</p> : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow className="border-border hover:bg-transparent">
                  <TableHead className="text-[10px] text-muted-foreground h-9">Index</TableHead>
                  <TableHead className="text-[10px] text-muted-foreground h-9">Dir</TableHead>
                  <TableHead className="text-[10px] text-muted-foreground h-9">Conf</TableHead>
                  <TableHead className="text-[10px] text-muted-foreground h-9">Tech</TableHead>
                  <TableHead className="text-[10px] text-muted-foreground h-9">Sent</TableHead>
                  <TableHead className="text-[10px] text-muted-foreground h-9">Grk</TableHead>
                  <TableHead className="text-[10px] text-muted-foreground h-9">Size</TableHead>
                  <TableHead className="text-[10px] text-muted-foreground h-9">Status</TableHead>
                  <TableHead className="text-[10px] text-muted-foreground h-9">Action</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {filtered.map(s => (
                    <React.Fragment key={s.id}>
                      <TableRow className="border-border cursor-pointer hover:bg-secondary/30" onClick={() => setExpanded(expanded === s.id ? null : s.id)}>
                        <TableCell className="text-xs font-mono py-2">{s.index}</TableCell>
                        <TableCell className="py-2"><DirBadge direction={s.direction} /></TableCell>
                        <TableCell className="py-2"><ConfBadge score={s.confidence_score} /></TableCell>
                        <TableCell className="text-xs font-mono py-2">{s.technical_score}</TableCell>
                        <TableCell className="text-xs font-mono py-2">{s.sentiment_score}</TableCell>
                        <TableCell className="text-xs font-mono py-2">{s.greeks_score}</TableCell>
                        <TableCell className="text-xs font-mono py-2">{s.position_size_pct}</TableCell>
                        <TableCell className="py-2"><StatusBadge status={s.status} /></TableCell>
                        <TableCell className="py-2">
                          {s.status === 'Pending' && (
                            <Button size="sm" className="h-6 text-[10px] rounded-sm bg-primary hover:bg-primary/90 gap-1 px-2"
                              onClick={e => { e.stopPropagation(); setConfirm(s) }} disabled={executeLoading}>
                              <RiPlayLine /> Execute
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                      {expanded === s.id && (
                        <TableRow className="border-border">
                          <TableCell colSpan={9} className="p-3 bg-secondary/20">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs mb-2">
                              <div><span className="text-muted-foreground">Instrument: </span><span className="font-mono">{s.instrument}</span></div>
                              <div><span className="text-muted-foreground">Entry: </span><span className="font-mono">{s.entry_range}</span></div>
                              <div><span className="text-muted-foreground">SL: </span><span className="font-mono text-red-400">{s.stop_loss}</span></div>
                              <div><span className="text-muted-foreground">T1: </span><span className="font-mono text-emerald-400">{s.target_1}</span></div>
                              <div><span className="text-muted-foreground">T2: </span><span className="font-mono text-emerald-400">{s.target_2}</span></div>
                              <div><span className="text-muted-foreground">R:R: </span><span className="font-mono">{s.risk_reward_ratio}</span></div>
                              <div><span className="text-muted-foreground">Time: </span><span className="font-mono">{s.timestamp}</span></div>
                            </div>
                            {s.analysis_narrative && (
                              <div className="p-2 rounded-sm bg-card border border-border">
                                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Analysis</p>
                                <p className="text-xs leading-relaxed">{s.analysis_narrative}</p>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!confirm} onOpenChange={() => setConfirm(null)}>
        <DialogContent className="bg-card border-border rounded-sm max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Confirm Order Execution</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">Review signal details before placing.</DialogDescription>
          </DialogHeader>
          {confirm && (
            <div className="grid grid-cols-2 gap-2 text-xs py-2">
              <div><span className="text-muted-foreground">Index: </span>{confirm.index}</div>
              <div className="flex items-center gap-1"><span className="text-muted-foreground">Dir: </span><DirBadge direction={confirm.direction} /></div>
              <div className="flex items-center gap-1"><span className="text-muted-foreground">Conf: </span><ConfBadge score={confirm.confidence_score} /></div>
              <div><span className="text-muted-foreground">Instr: </span>{confirm.instrument}</div>
              <div><span className="text-muted-foreground">Entry: </span>{confirm.entry_range}</div>
              <div><span className="text-muted-foreground">SL: </span><span className="text-red-400">{confirm.stop_loss}</span></div>
              <div><span className="text-muted-foreground">Target: </span><span className="text-emerald-400">{confirm.target_1}</span></div>
              <div><span className="text-muted-foreground">Size: </span>{confirm.position_size_pct}%</div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirm(null)} className="rounded-sm text-xs border-border">Cancel</Button>
            <Button onClick={() => { if (confirm) { onExecuteSignal(confirm); setConfirm(null) } }}
              disabled={executeLoading} className="rounded-sm text-xs bg-primary hover:bg-primary/90 gap-1">
              {executeLoading ? <Spin /> : <RiCheckLine />} Place Order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ──────────────────────────────────────────────────
// POSITIONS & ORDERS SCREEN
// ──────────────────────────────────────────────────

function PositionsScreen({ positions, orders, onRefresh, loading }: {
  positions: Position[]; orders: Order[]; onRefresh: () => void; loading: boolean
}) {
  const open = Array.isArray(positions) ? positions.filter(p => (p.status || '').toUpperCase() === 'OPEN') : []

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Positions & Orders</h2>
        <Button onClick={onRefresh} disabled={loading} variant="outline" className="rounded-sm text-xs border-border gap-1">
          {loading ? <Spin /> : <RiRefreshLine />} Refresh
        </Button>
      </div>

      <Tabs defaultValue="positions" className="w-full">
        <TabsList className="bg-secondary border border-border rounded-sm h-9">
          <TabsTrigger value="positions" className="rounded-sm text-xs data-[state=active]:bg-primary data-[state=active]:text-white">Open ({open.length})</TabsTrigger>
          <TabsTrigger value="orders" className="rounded-sm text-xs data-[state=active]:bg-primary data-[state=active]:text-white">Orders ({orders.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="positions" className="mt-3">
          {open.length > 0 && (
            <Card className="bg-card border-border rounded-sm mb-3">
              <CardContent className="p-3 flex items-center gap-4">
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Risk</span>
                <Progress value={Math.min(open.length * 15, 100)} className="flex-1 h-2 bg-secondary" />
                <span className="text-xs font-mono">{Math.min(open.length * 15, 100)}%</span>
              </CardContent>
            </Card>
          )}
          {loading ? <LoadBlock rows={4} /> : open.length === 0 ? (
            <Card className="bg-card border-border rounded-sm"><CardContent className="p-8 text-center"><RiStockLine className="text-3xl text-muted-foreground mx-auto mb-2" /><p className="text-sm text-muted-foreground">No open positions</p></CardContent></Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {open.map((p, i) => {
                const pp = formatPnL(p.unrealized_pnl)
                return (
                  <Card key={i} className="bg-card border-border rounded-sm">
                    <CardContent className="p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium font-mono">{p.instrument}</span>
                        <span className={`text-sm font-semibold font-mono ${pp.isPositive ? 'text-emerald-400' : 'text-red-400'}`}>{pp.text}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div><span className="text-muted-foreground block text-[10px]">Qty</span><span className="font-mono">{p.qty}</span></div>
                        <div><span className="text-muted-foreground block text-[10px]">Entry</span><span className="font-mono">{p.entry_price}</span></div>
                        <div><span className="text-muted-foreground block text-[10px]">LTP</span><span className="font-mono">{p.ltp}</span></div>
                        <div><span className="text-muted-foreground block text-[10px]">SL</span><span className="font-mono text-red-400">{p.sl_level}</span></div>
                        <div><span className="text-muted-foreground block text-[10px]">Trail</span><span className="font-mono text-amber-400">{p.trailing_sl}</span></div>
                        <div><span className="text-muted-foreground block text-[10px]">Target</span><span className="font-mono text-emerald-400">{p.target}</span></div>
                      </div>
                      {p.time_in_trade && <p className="text-[9px] text-muted-foreground mt-2 flex items-center gap-1"><RiTimerLine />{p.time_in_trade}</p>}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="orders" className="mt-3">
          <Card className="bg-card border-border rounded-sm">
            <CardContent className="p-0">
              {orders.length === 0 ? <p className="text-xs text-muted-foreground text-center py-8">No orders yet</p> : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader><TableRow className="border-border hover:bg-transparent">
                      <TableHead className="text-[10px] text-muted-foreground h-9">ID</TableHead>
                      <TableHead className="text-[10px] text-muted-foreground h-9">Instrument</TableHead>
                      <TableHead className="text-[10px] text-muted-foreground h-9">Dir</TableHead>
                      <TableHead className="text-[10px] text-muted-foreground h-9">Type</TableHead>
                      <TableHead className="text-[10px] text-muted-foreground h-9">Qty</TableHead>
                      <TableHead className="text-[10px] text-muted-foreground h-9">Price</TableHead>
                      <TableHead className="text-[10px] text-muted-foreground h-9">SL</TableHead>
                      <TableHead className="text-[10px] text-muted-foreground h-9">Target</TableHead>
                      <TableHead className="text-[10px] text-muted-foreground h-9">Status</TableHead>
                      <TableHead className="text-[10px] text-muted-foreground h-9">Time</TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {orders.map((o, i) => (
                        <TableRow key={i} className="border-border">
                          <TableCell className="text-xs font-mono py-1.5">{o.order_id}</TableCell>
                          <TableCell className="text-xs font-mono py-1.5">{o.instrument}</TableCell>
                          <TableCell className="py-1.5"><DirBadge direction={o.direction} /></TableCell>
                          <TableCell className="text-xs py-1.5">{o.order_type}</TableCell>
                          <TableCell className="text-xs font-mono py-1.5">{o.quantity}</TableCell>
                          <TableCell className="text-xs font-mono py-1.5">{o.price}</TableCell>
                          <TableCell className="text-xs font-mono py-1.5 text-red-400">{o.stop_loss}</TableCell>
                          <TableCell className="text-xs font-mono py-1.5 text-emerald-400">{o.target}</TableCell>
                          <TableCell className="py-1.5"><StatusBadge status={o.status} /></TableCell>
                          <TableCell className="text-xs text-muted-foreground py-1.5">{o.timestamp}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ──────────────────────────────────────────────────
// ANALYTICS SCREEN
// ──────────────────────────────────────────────────

function AnalyticsScreen({ data, onRun, loading }: {
  data: AnalyticsData | null; onRun: () => void; loading: boolean
}) {
  const eqRaw = data ? safeParseJSON(data.equity_curve) : null
  const stRaw = data ? safeParseJSON(data.strategy_breakdown) : null
  const sugRaw = data ? safeParseJSON(data.improvement_suggestions) : null
  const bestRaw = data ? safeParseJSON(data.best_trades) : null
  const worstRaw = data ? safeParseJSON(data.worst_trades) : null
  const eqData = Array.isArray(eqRaw) ? eqRaw : []
  const stData = Array.isArray(stRaw) ? stRaw : []

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Trade Analytics</h2>
        <Button onClick={onRun} disabled={loading} className="bg-primary hover:bg-primary/90 rounded-sm text-xs gap-1">
          {loading ? <Spin /> : <RiBarChartGroupedLine />} {loading ? 'Analyzing...' : 'View Analytics'}
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">{Array.from({ length: 6 }).map((_, i) => <Card key={i} className="bg-card border-border rounded-sm"><CardContent className="p-4"><Skeleton className="h-12 bg-secondary" /></CardContent></Card>)}</div>
      ) : !data ? (
        <Card className="bg-card border-border rounded-sm"><CardContent className="p-12 text-center">
          <RiBarChartGroupedLine className="text-4xl text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground mb-1">No analytics data yet</p>
          <p className="text-xs text-muted-foreground">Click &quot;View Analytics&quot; to generate a report</p>
        </CardContent></Card>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <StatCard label="Total P&L" value={data.total_pnl} icon={RiExchangeDollarLine} color={formatPnL(data.total_pnl).isPositive ? 'text-emerald-400' : 'text-red-400'} />
            <StatCard label="Win Rate" value={data.win_rate} icon={RiPercentLine} color="text-emerald-400" />
            <StatCard label="Avg Win" value={data.avg_win} icon={RiArrowUpLine} color="text-emerald-400" />
            <StatCard label="Avg Loss" value={data.avg_loss} icon={RiArrowDownLine} color="text-red-400" />
            <StatCard label="Drawdown" value={data.max_drawdown} icon={RiLineChartLine} color="text-red-400" />
            <StatCard label="Sharpe" value={data.sharpe_ratio} icon={RiFundsLine} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <StatCard label="Profit Factor" value={data.profit_factor} icon={RiExchangeDollarLine} />
            <StatCard label="Total Trades" value={data.total_trades} icon={RiFileListLine} />
          </div>

          {eqData.length > 0 && (
            <Card className="bg-card border-border rounded-sm">
              <CardHeader className="pb-2 px-4 pt-3"><CardTitle className="text-sm font-medium">P&L Equity Curve</CardTitle></CardHeader>
              <CardContent className="px-4 pb-3">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={eqData}>
                      <defs><linearGradient id="gPnl" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="hsl(160,70%,50%)" stopOpacity={0.3} /><stop offset="95%" stopColor="hsl(160,70%,50%)" stopOpacity={0} /></linearGradient></defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(220,18%,18%)" />
                      <XAxis dataKey="date" stroke="hsl(220,12%,55%)" tick={{ fontSize: 10 }} />
                      <YAxis stroke="hsl(220,12%,55%)" tick={{ fontSize: 10 }} />
                      <RTooltip contentStyle={{ background: 'hsl(220,22%,10%)', border: '1px solid hsl(220,18%,18%)', borderRadius: '2px', fontSize: 11 }} />
                      <Area type="monotone" dataKey="pnl" stroke="hsl(160,70%,50%)" fill="url(#gPnl)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          {stData.length > 0 && (
            <Card className="bg-card border-border rounded-sm">
              <CardHeader className="pb-2 px-4 pt-3"><CardTitle className="text-sm font-medium">Strategy Breakdown</CardTitle></CardHeader>
              <CardContent className="px-4 pb-3 overflow-x-auto">
                <Table>
                  <TableHeader><TableRow className="border-border hover:bg-transparent">
                    {Object.keys(stData[0] || {}).map(k => <TableHead key={k} className="text-[10px] text-muted-foreground h-8 capitalize">{k.replace(/_/g, ' ')}</TableHead>)}
                  </TableRow></TableHeader>
                  <TableBody>
                    {stData.map((row: Record<string, unknown>, i: number) => (
                      <TableRow key={i} className="border-border">
                        {Object.values(row).map((v, j) => <TableCell key={j} className="text-xs font-mono py-1.5">{String(v)}</TableCell>)}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {sugRaw && (
            <Card className="bg-card border-border rounded-sm">
              <CardHeader className="pb-2 px-4 pt-3"><CardTitle className="text-sm font-medium flex items-center gap-2"><RiInformationLine className="text-primary" /> AI Improvement Suggestions</CardTitle></CardHeader>
              <CardContent className="px-4 pb-3">
                {Array.isArray(sugRaw) ? (
                  <ul className="space-y-2">{sugRaw.map((s: unknown, i: number) => <li key={i} className="text-xs leading-relaxed flex items-start gap-2"><RiCheckboxCircleLine className="text-primary mt-0.5 flex-shrink-0" /><span>{String(s)}</span></li>)}</ul>
                ) : <p className="text-xs leading-relaxed">{String(sugRaw)}</p>}
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {bestRaw && <Card className="bg-card border-border rounded-sm"><CardHeader className="pb-2 px-4 pt-3"><CardTitle className="text-sm font-medium text-emerald-400 flex items-center gap-2"><RiArrowUpLine /> Best Trades</CardTitle></CardHeader><CardContent className="px-4 pb-3"><p className="text-xs leading-relaxed whitespace-pre-wrap">{typeof bestRaw === 'string' ? bestRaw : JSON.stringify(bestRaw, null, 2)}</p></CardContent></Card>}
            {worstRaw && <Card className="bg-card border-border rounded-sm"><CardHeader className="pb-2 px-4 pt-3"><CardTitle className="text-sm font-medium text-red-400 flex items-center gap-2"><RiArrowDownLine /> Worst Trades</CardTitle></CardHeader><CardContent className="px-4 pb-3"><p className="text-xs leading-relaxed whitespace-pre-wrap">{typeof worstRaw === 'string' ? worstRaw : JSON.stringify(worstRaw, null, 2)}</p></CardContent></Card>}
          </div>
        </>
      )}
    </div>
  )
}

// ──────────────────────────────────────────────────
// SETTINGS SCREEN
// ──────────────────────────────────────────────────

function SettingsScreen({ settings, setSettings, schedules, schedulesLoading, onToggleSched, onTriggerSched, schedLogs, onLoadLogs }: {
  settings: SettingsState; setSettings: React.Dispatch<React.SetStateAction<SettingsState>>
  schedules: Schedule[]; schedulesLoading: boolean; onToggleSched: (s: Schedule) => void
  onTriggerSched: (id: string) => void; schedLogs: Record<string, ExecutionLog[]>; onLoadLogs: (id: string) => void
}) {
  const [expSched, setExpSched] = useState<string | null>(null)
  const allIdx = ['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'SENSEX']

  const getSchedName = (agentId: string) => {
    if (agentId === AGENT_IDS.researchCoordinator) return 'Research Coordinator'
    if (agentId === AGENT_IDS.positionMonitor) return 'Position Monitor'
    if (agentId === AGENT_IDS.alertDispatcher) return 'Alert Dispatcher'
    return 'Agent Schedule'
  }

  return (
    <div className="space-y-4 max-w-4xl">
      <h2 className="text-lg font-semibold">Settings</h2>

      <Card className="bg-card border-border rounded-sm">
        <CardHeader className="pb-2 px-4 pt-3"><CardTitle className="text-sm font-medium flex items-center gap-2"><RiDatabase2Line className="text-primary" /> API Configuration</CardTitle></CardHeader>
        <CardContent className="px-4 pb-4 space-y-2">
          <div className="flex items-center gap-3"><div className="w-2 h-2 rounded-full bg-emerald-400" /><span className="text-xs">Kotak Neo API</span><Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 rounded-sm text-[10px]">Connected</Badge></div>
          <div className="flex items-center gap-3"><div className="w-2 h-2 rounded-full bg-emerald-400" /><span className="text-xs">Lyzr Agent Platform</span><Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 rounded-sm text-[10px]">Active</Badge></div>
        </CardContent>
      </Card>

      <Card className="bg-card border-border rounded-sm">
        <CardHeader className="pb-2 px-4 pt-3">
          <CardTitle className="text-sm font-medium">Strategy Parameters</CardTitle>
          <CardDescription className="text-xs text-muted-foreground">Analysis factor weights</CardDescription>
        </CardHeader>
        <CardContent className="px-4 pb-4 space-y-4">
          {[
            { key: 'technicalWeight' as const, label: 'Technical' },
            { key: 'sentimentWeight' as const, label: 'Sentiment' },
            { key: 'greeksWeight' as const, label: 'Greeks' },
          ].map(({ key, label }) => (
            <div key={key}>
              <div className="flex items-center justify-between mb-1">
                <Label className="text-xs">{label} Weight</Label>
                <span className="text-xs font-mono text-primary">{settings[key]}%</span>
              </div>
              <Slider value={[settings[key]]} onValueChange={([v]) => setSettings(s => ({ ...s, [key]: v }))} max={100} step={5} />
            </div>
          ))}
          <Separator className="bg-border" />
          <div>
            <Label className="text-xs text-muted-foreground mb-2 block">Enabled Indices</Label>
            <div className="flex flex-wrap gap-3">
              {allIdx.map(idx => (
                <label key={idx} className="flex items-center gap-2 text-xs cursor-pointer">
                  <Checkbox checked={settings.enabledIndices.includes(idx)}
                    onCheckedChange={checked => setSettings(s => ({ ...s, enabledIndices: checked ? [...s.enabledIndices, idx] : s.enabledIndices.filter(i => i !== idx) }))}
                    className="rounded-sm border-border" />
                  {idx}
                </label>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border-border rounded-sm">
        <CardHeader className="pb-2 px-4 pt-3"><CardTitle className="text-sm font-medium flex items-center gap-2"><RiShieldLine className="text-primary" /> Risk Management</CardTitle></CardHeader>
        <CardContent className="px-4 pb-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1"><Label className="text-xs">Position Sizing %</Label><span className="text-xs font-mono text-primary">{settings.positionSizePct}%</span></div>
              <Slider value={[settings.positionSizePct]} onValueChange={([v]) => setSettings(s => ({ ...s, positionSizePct: v }))} max={25} step={1} />
            </div>
            <div><Label className="text-xs mb-1 block">Portfolio Stop-Loss %</Label><Input type="number" value={settings.portfolioStopLossPct} onChange={e => setSettings(s => ({ ...s, portfolioStopLossPct: Number(e.target.value) }))} className="h-8 text-xs rounded-sm bg-input border-border" /></div>
            <div><Label className="text-xs mb-1 block">Trailing SL Type</Label>
              <Select value={settings.trailingSLType} onValueChange={v => setSettings(s => ({ ...s, trailingSLType: v }))}>
                <SelectTrigger className="h-8 text-xs rounded-sm bg-input border-border"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover border-border rounded-sm">
                  <SelectItem value="percentage">Percentage Based</SelectItem>
                  <SelectItem value="atr">ATR Based</SelectItem>
                  <SelectItem value="fixed">Fixed Points</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs mb-1 block">Max Concurrent Positions</Label><Input type="number" value={settings.maxConcurrentPositions} onChange={e => setSettings(s => ({ ...s, maxConcurrentPositions: Number(e.target.value) }))} className="h-8 text-xs rounded-sm bg-input border-border" /></div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border-border rounded-sm">
        <CardHeader className="pb-2 px-4 pt-3"><CardTitle className="text-sm font-medium flex items-center gap-2"><RiNotification3Line className="text-primary" /> Alert Preferences</CardTitle></CardHeader>
        <CardContent className="px-4 pb-4 space-y-3">
          {([
            { key: 'alertSignals' as const, label: 'Signal Triggers' },
            { key: 'alertFills' as const, label: 'Order Fills' },
            { key: 'alertExits' as const, label: 'Position Exits' },
            { key: 'alertRiskBreaches' as const, label: 'Risk Breaches' },
            { key: 'alertErrors' as const, label: 'System Errors' },
          ]).map(({ key, label }) => (
            <div key={key} className="flex items-center justify-between">
              <Label className="text-xs">{label}</Label>
              <Switch checked={settings[key]} onCheckedChange={checked => setSettings(s => ({ ...s, [key]: checked }))} />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="bg-card border-border rounded-sm">
        <CardHeader className="pb-2 px-4 pt-3">
          <CardTitle className="text-sm font-medium flex items-center gap-2"><RiCalendarLine className="text-primary" /> Schedule Management</CardTitle>
          <CardDescription className="text-xs text-muted-foreground">Manage automated agent schedules</CardDescription>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          {schedulesLoading ? <LoadBlock rows={3} /> : schedules.length === 0 ? <p className="text-xs text-muted-foreground text-center py-4">No schedules found</p> : (
            <div className="space-y-3">
              {schedules.map(sch => (
                <div key={sch.id} className="border border-border rounded-sm">
                  <div className="p-3 flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-medium">{getSchedName(sch.agent_id)}</span>
                        <Badge className={`rounded-sm text-[9px] ${sch.is_active ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-red-500/20 text-red-400 border-red-500/30'}`}>{sch.is_active ? 'Active' : 'Paused'}</Badge>
                      </div>
                      <div className="flex items-center gap-3 text-[9px] text-muted-foreground">
                        <span>{cronToHuman(sch.cron_expression)}</span>
                        <span>TZ: {sch.timezone}</span>
                        {sch.next_run_time && <span>Next: {new Date(sch.next_run_time).toLocaleString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <TooltipProvider><Tooltip><TooltipTrigger asChild>
                        <Button size="sm" variant="outline" className="h-7 w-7 p-0 rounded-sm border-border" onClick={() => onToggleSched(sch)}>
                          {sch.is_active ? <RiPauseLine className="text-xs" /> : <RiPlayLine className="text-xs" />}
                        </Button>
                      </TooltipTrigger><TooltipContent className="bg-popover border-border rounded-sm"><p className="text-xs">{sch.is_active ? 'Pause' : 'Resume'}</p></TooltipContent></Tooltip></TooltipProvider>
                      <TooltipProvider><Tooltip><TooltipTrigger asChild>
                        <Button size="sm" variant="outline" className="h-7 w-7 p-0 rounded-sm border-border" onClick={() => onTriggerSched(sch.id)}>
                          <RiFlashlightLine className="text-xs" />
                        </Button>
                      </TooltipTrigger><TooltipContent className="bg-popover border-border rounded-sm"><p className="text-xs">Trigger Now</p></TooltipContent></Tooltip></TooltipProvider>
                      <Button size="sm" variant="ghost" className="h-7 text-[10px] rounded-sm text-muted-foreground gap-1"
                        onClick={() => { const nid = expSched === sch.id ? null : sch.id; setExpSched(nid); if (nid) onLoadLogs(nid) }}>
                        <RiHistoryLine /> Logs
                      </Button>
                    </div>
                  </div>
                  {expSched === sch.id && (
                    <div className="border-t border-border p-3 bg-secondary/20">
                      <p className="text-[10px] text-muted-foreground mb-2 uppercase tracking-wider">Execution History</p>
                      {!schedLogs[sch.id] || schedLogs[sch.id].length === 0 ? <p className="text-xs text-muted-foreground">No logs</p> : (
                        <div className="space-y-1">
                          {schedLogs[sch.id].slice(0, 5).map(log => (
                            <div key={log.id} className="flex items-center gap-2 text-[9px]">
                              <div className={`w-1.5 h-1.5 rounded-full ${log.success ? 'bg-emerald-400' : 'bg-red-400'}`} />
                              <span className="text-muted-foreground">{new Date(log.executed_at).toLocaleString('en-IN')}</span>
                              <Badge className={`text-[8px] rounded-sm ${log.success ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>{log.success ? 'OK' : 'Fail'}</Badge>
                              {log.error_message && <span className="text-red-400 truncate">{log.error_message}</span>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ──────────────────────────────────────────────────
// ALERTS PANEL
// ──────────────────────────────────────────────────

function AlertsPanel({ open, onClose, alerts, onRefresh, loading }: {
  open: boolean; onClose: () => void; alerts: AlertItem[]; onRefresh: () => void; loading: boolean
}) {
  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent className="bg-card border-l border-border w-96 p-0">
        <SheetHeader className="p-4 border-b border-border">
          <div className="flex items-center justify-between">
            <SheetTitle className="text-sm font-semibold flex items-center gap-2"><RiNotification3Line className="text-primary" /> Alerts</SheetTitle>
            <Button size="sm" variant="ghost" className="h-7 text-xs rounded-sm" onClick={onRefresh} disabled={loading}>
              {loading ? <Spin /> : <RiRefreshLine />}
            </Button>
          </div>
        </SheetHeader>
        <ScrollArea className="h-[calc(100vh-80px)]">
          <div className="p-4 space-y-2">
            {alerts.length === 0 ? <p className="text-xs text-muted-foreground text-center py-8">No alerts</p> : alerts.map((a, i) => (
              <div key={a.id || i} className={`p-3 rounded-sm border ${a.severity === 'CRITICAL' ? 'border-red-500/30 bg-red-500/5' : a.severity === 'HIGH' ? 'border-amber-500/30 bg-amber-500/5' : 'border-border bg-secondary/20'}`}>
                <div className="flex items-start gap-2">
                  <div className={`mt-0.5 ${a.severity === 'CRITICAL' ? 'text-red-400' : a.severity === 'HIGH' ? 'text-amber-400' : a.severity === 'MEDIUM' ? 'text-primary' : 'text-muted-foreground'}`}>
                    {a.type === 'ERROR' || a.severity === 'CRITICAL' ? <RiErrorWarningLine /> : a.type === 'SIGNAL' ? <RiSignalWifiLine /> : a.type === 'ORDER_FILL' ? <RiCheckboxCircleLine /> : <RiAlertLine />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium">{a.title}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{a.message}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge className={`text-[8px] rounded-sm ${a.severity === 'CRITICAL' ? 'bg-red-500/20 text-red-400' : a.severity === 'HIGH' ? 'bg-amber-500/20 text-amber-400' : a.severity === 'MEDIUM' ? 'bg-primary/20 text-primary' : 'bg-secondary text-muted-foreground'}`}>{a.severity}</Badge>
                      <span className="text-[8px] text-muted-foreground">{a.timestamp}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}

// ──────────────────────────────────────────────────
// SIDEBAR COMPONENT
// ──────────────────────────────────────────────────

function AppSidebar({ active, setActive, collapsed, setCollapsed }: {
  active: NavId; setActive: (id: NavId) => void; collapsed: boolean; setCollapsed: (v: boolean) => void
}) {
  return (
    <div className={`fixed left-0 top-0 h-screen bg-[hsl(220,24%,8%)] border-r border-border flex flex-col z-50 transition-all duration-200 ${collapsed ? 'w-16' : 'w-56'}`}>
      <div className="flex items-center gap-2 p-3 border-b border-border h-14">
        <div className="w-8 h-8 rounded-sm bg-primary flex items-center justify-center flex-shrink-0"><RiFundsLine className="text-white text-lg" /></div>
        {!collapsed && <span className="font-semibold text-sm text-foreground tracking-wide">AlgoTrade Pro</span>}
      </div>
      <nav className="flex-1 py-2 px-2 space-y-1">
        {NAV_ITEMS.map(item => {
          const Icon = item.icon
          const isActive = active === item.id
          return (
            <button key={item.id} onClick={() => setActive(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-sm text-sm transition-colors ${isActive ? 'bg-primary/15 text-primary border border-primary/20' : 'text-muted-foreground hover:text-foreground hover:bg-secondary/50 border border-transparent'}`}>
              <Icon className={`text-lg flex-shrink-0 ${isActive ? 'text-primary' : ''}`} />
              {!collapsed && <span>{item.label}</span>}
            </button>
          )
        })}
      </nav>
      <div className="p-2 border-t border-border">
        <button onClick={() => setCollapsed(!collapsed)} className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-sm text-muted-foreground hover:text-foreground hover:bg-secondary/50 text-sm transition-colors">
          {collapsed ? <RiMenuUnfoldLine className="text-lg" /> : <RiMenuFoldLine className="text-lg" />}
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────────
// HEADER COMPONENT
// ──────────────────────────────────────────────────

function AppHeader({ pnl, alertCount, onAlertClick, collapsed }: {
  pnl: string; alertCount: number; onAlertClick: () => void; collapsed: boolean
}) {
  const [time, setTime] = useState(getISTTime())
  const [mktOpen, setMktOpen] = useState(isMarketOpen())
  useEffect(() => {
    const iv = setInterval(() => { setTime(getISTTime()); setMktOpen(isMarketOpen()) }, 1000)
    return () => clearInterval(iv)
  }, [])
  const p = formatPnL(pnl)

  return (
    <header className={`fixed top-0 right-0 h-14 bg-[hsl(220,24%,8%)] border-b border-border flex items-center justify-between px-4 z-40 transition-all duration-200 ${collapsed ? 'left-16' : 'left-56'}`}>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${mktOpen ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`} />
          <span className="text-xs text-muted-foreground">{mktOpen ? 'Market Open' : 'Market Closed'}</span>
        </div>
        <Separator orientation="vertical" className="h-5" />
        <span className="text-xs text-muted-foreground font-mono">{time} IST</span>
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider">P&L</span>
          <span className={`text-sm font-semibold font-mono ${p.isPositive ? 'text-emerald-400' : 'text-red-400'}`}>{p.text}</span>
        </div>
        <Separator orientation="vertical" className="h-5" />
        <button onClick={onAlertClick} className="relative p-2 rounded-sm hover:bg-secondary/50 transition-colors">
          <RiNotification3Line className="text-lg text-muted-foreground" />
          {alertCount > 0 && <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-destructive text-white text-[9px] font-bold rounded-full flex items-center justify-center">{alertCount > 9 ? '9+' : alertCount}</span>}
        </button>
      </div>
    </header>
  )
}

// ──────────────────────────────────────────────────
// MAIN APP
// ──────────────────────────────────────────────────

export default function AlgoTradeProPage() {
  const [nav, setNav] = useState<NavId>('dashboard')
  const [collapsed, setCollapsed] = useState(false)
  const [alertsOpen, setAlertsOpen] = useState(false)

  const [signals, setSignals] = useState<Signal[]>([])
  const [positions, setPositions] = useState<Position[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [alerts, setAlerts] = useState<AlertItem[]>([])
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [pnl, setPnl] = useState('0')

  const [researchLoading, setResearchLoading] = useState(false)
  const [execLoading, setExecLoading] = useState(false)
  const [posLoading, setPosLoading] = useState(false)
  const [anaLoading, setAnaLoading] = useState(false)
  const [alertLoading, setAlertLoading] = useState(false)

  const [settings, setSettings] = useState<SettingsState>({
    technicalWeight: 40, sentimentWeight: 30, greeksWeight: 30,
    enabledIndices: ['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'SENSEX'],
    positionSizePct: 5, portfolioStopLossPct: 3, trailingSLType: 'percentage', maxConcurrentPositions: 5,
    alertSignals: true, alertFills: true, alertExits: true, alertRiskBreaches: true, alertErrors: true,
  })

  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [schedLoading, setSchedLoading] = useState(false)
  const [schedLogs, setSchedLogs] = useState<Record<string, ExecutionLog[]>>({})
  const [error, setError] = useState<string | null>(null)

  // ── Handlers ──

  const addAlert = useCallback((type: string, severity: string, title: string, message: string) => {
    setAlerts(prev => [{ id: genId(), type, severity, title, message, timestamp: new Date().toLocaleTimeString('en-IN'), action_required: '' }, ...prev])
  }, [])

  const runResearch = useCallback(async () => {
    setResearchLoading(true); setError(null)
    try {
      const result: AIAgentResponse = await callAIAgent(
        `Run complete multi-factor analysis across: ${settings.enabledIndices.join(', ')}. Weights: Technical ${settings.technicalWeight}%, Sentiment ${settings.sentimentWeight}%, Greeks ${settings.greeksWeight}%. Generate trade signals with confidence >= 65. Include entry, SL, targets, risk-reward.`,
        AGENT_IDS.researchCoordinator
      )
      if (result.success) {
        const d = result.response?.result || {}
        const raw = safeParseJSON(d.signals)
        const parsed: Signal[] = []
        if (Array.isArray(raw)) {
          raw.forEach((s: Record<string, unknown>) => {
            parsed.push({
              id: genId(), index: String(s.index || ''), direction: String(s.direction || ''),
              confidence_score: Number(s.confidence_score || s.confidence || 0),
              technical_score: Number(s.technical_score || 0), sentiment_score: Number(s.sentiment_score || 0), greeks_score: Number(s.greeks_score || 0),
              instrument: String(s.instrument || ''), position_size_pct: String(s.position_size_pct || ''),
              entry_range: String(s.entry_range || s.entry || ''), stop_loss: String(s.stop_loss || ''),
              target_1: String(s.target_1 || s.target || ''), target_2: String(s.target_2 || ''),
              risk_reward_ratio: String(s.risk_reward_ratio || ''), analysis_narrative: String(s.analysis_narrative || s.analysis || ''),
              timestamp: String(s.timestamp || new Date().toISOString()), status: 'Pending',
            })
          })
        } else if (d.top_signal) {
          const ts = safeParseJSON(d.top_signal) as Record<string, unknown>
          if (ts && typeof ts === 'object') {
            parsed.push({
              id: genId(), index: String(ts.index || ''), direction: String(ts.direction || ''),
              confidence_score: Number(ts.confidence_score || 0), technical_score: Number(ts.technical_score || 0),
              sentiment_score: Number(ts.sentiment_score || 0), greeks_score: Number(ts.greeks_score || 0),
              instrument: String(ts.instrument || ''), position_size_pct: String(ts.position_size_pct || ''),
              entry_range: String(ts.entry_range || ''), stop_loss: String(ts.stop_loss || ''),
              target_1: String(ts.target_1 || ''), target_2: String(ts.target_2 || ''),
              risk_reward_ratio: String(ts.risk_reward_ratio || ''), analysis_narrative: String(ts.analysis_narrative || d.market_summary || ''),
              timestamp: String(d.analysis_timestamp || new Date().toISOString()), status: 'Pending',
            })
          }
        }
        if (parsed.length > 0) setSignals(prev => [...parsed, ...prev])
        addAlert('SIGNAL', 'MEDIUM', `Research Complete: ${d.total_signals_generated || parsed.length} signals`, String(d.recommendation || d.market_summary || 'Analysis done'))
      } else { setError(result.error || 'Research failed') }
    } catch (e) { setError(e instanceof Error ? e.message : 'Research failed') }
    finally { setResearchLoading(false) }
  }, [settings, addAlert])

  const executeSignal = useCallback(async (signal: Signal) => {
    setExecLoading(true); setError(null)
    try {
      const result: AIAgentResponse = await callAIAgent(
        `Execute: Index=${signal.index}, Dir=${signal.direction}, Instrument=${signal.instrument}, Confidence=${signal.confidence_score}, Entry=${signal.entry_range}, SL=${signal.stop_loss}, T1=${signal.target_1}, Size=${signal.position_size_pct}%. Signal ID: ${signal.id}`,
        AGENT_IDS.orderExecution
      )
      if (result.success) {
        const d = result.response?.result || {}
        setOrders(prev => [{
          order_id: String(d.order_id || genId()), signal_id: String(d.signal_id || signal.id),
          instrument: String(d.instrument || signal.instrument), direction: String(d.direction || signal.direction),
          order_type: String(d.order_type || 'LIMIT'), quantity: String(d.quantity || ''),
          price: String(d.price || signal.entry_range), stop_loss: String(d.stop_loss || signal.stop_loss),
          target: String(d.target || signal.target_1), status: String(d.status || 'PLACED'),
          message: String(d.message || ''), timestamp: String(d.timestamp || new Date().toISOString()),
        }, ...prev])
        setSignals(prev => prev.map(s => s.id === signal.id ? { ...s, status: 'Executed' as const } : s))
        addAlert('ORDER_FILL', 'HIGH', `Order ${d.status || 'Placed'}: ${signal.instrument}`, String(d.message || `${signal.direction} order for ${signal.instrument}`))
      } else { setError(result.error || 'Execution failed') }
    } catch (e) { setError(e instanceof Error ? e.message : 'Execution failed') }
    finally { setExecLoading(false) }
  }, [addAlert])

  const refreshPositions = useCallback(async () => {
    setPosLoading(true); setError(null)
    try {
      const result: AIAgentResponse = await callAIAgent(
        'Check all open positions against SL, trailing SL, and targets. Report P&L, risk, margin. Trigger exits if breached.',
        AGENT_IDS.positionMonitor
      )
      if (result.success) {
        const d = result.response?.result || {}
        const raw = safeParseJSON(d.positions)
        if (Array.isArray(raw)) {
          setPositions(raw.map((p: Record<string, unknown>) => ({
            instrument: String(p.instrument || ''), qty: String(p.qty || p.quantity || ''),
            entry_price: String(p.entry_price || ''), ltp: String(p.ltp || p.current_price || ''),
            unrealized_pnl: String(p.unrealized_pnl || p.pnl || ''), pnl_pct: String(p.pnl_pct || ''),
            sl_level: String(p.sl_level || p.stop_loss || ''), trailing_sl: String(p.trailing_sl || ''),
            target: String(p.target || ''), status: String(p.status || 'OPEN'),
            exit_reason: String(p.exit_reason || ''), time_in_trade: String(p.time_in_trade || ''),
          })))
        }
        if (d.portfolio_pnl) setPnl(String(d.portfolio_pnl))
        const rawA = safeParseJSON(d.alerts)
        if (Array.isArray(rawA)) rawA.forEach((a: Record<string, unknown>) => addAlert(String(a.type || 'EXIT'), String(a.severity || 'HIGH'), String(a.title || 'Position Update'), String(a.message || '')))
      } else { setError(result.error || 'Refresh failed') }
    } catch (e) { setError(e instanceof Error ? e.message : 'Refresh failed') }
    finally { setPosLoading(false) }
  }, [addAlert])

  const runAnalytics = useCallback(async () => {
    setAnaLoading(true); setError(null)
    try {
      const result: AIAgentResponse = await callAIAgent(
        `Analyze trade journal. Orders: ${orders.length}. Data: ${JSON.stringify(orders.slice(0, 10))}. Generate metrics, equity curve, strategy breakdown, suggestions.`,
        AGENT_IDS.tradeAnalytics
      )
      if (result.success) {
        const d = result.response?.result || {}
        setAnalytics({
          total_pnl: String(d.total_pnl || '0'), win_rate: String(d.win_rate || '0%'),
          avg_win: String(d.avg_win || '0'), avg_loss: String(d.avg_loss || '0'),
          profit_factor: String(d.profit_factor || '0'), max_drawdown: String(d.max_drawdown || '0'),
          sharpe_ratio: String(d.sharpe_ratio || '0'), total_trades: String(d.total_trades || orders.length),
          equity_curve: String(d.equity_curve || '[]'), strategy_breakdown: String(d.strategy_breakdown || '[]'),
          monthly_performance: String(d.monthly_performance || '[]'),
          improvement_suggestions: String(d.improvement_suggestions || ''),
          best_trades: String(d.best_trades || ''), worst_trades: String(d.worst_trades || ''),
        })
      } else { setError(result.error || 'Analytics failed') }
    } catch (e) { setError(e instanceof Error ? e.message : 'Analytics failed') }
    finally { setAnaLoading(false) }
  }, [orders])

  const refreshAlerts = useCallback(async () => {
    setAlertLoading(true)
    try {
      const result: AIAgentResponse = await callAIAgent(
        `Check system events. Stats: ${signals.length} signals, ${orders.length} orders, ${positions.length} positions. Dispatch notifications.`,
        AGENT_IDS.alertDispatcher
      )
      if (result.success) {
        const d = result.response?.result || {}
        const raw = safeParseJSON(d.alerts)
        if (Array.isArray(raw)) {
          const na: AlertItem[] = raw.map((a: Record<string, unknown>) => ({
            id: genId(), type: String(a.type || 'INFO'), severity: String(a.severity || 'LOW'),
            title: String(a.title || ''), message: String(a.message || ''),
            timestamp: String(a.timestamp || new Date().toLocaleTimeString('en-IN')), action_required: String(a.action_required || ''),
          }))
          setAlerts(prev => [...na, ...prev])
        }
      }
    } catch { /* silent */ }
    finally { setAlertLoading(false) }
  }, [signals.length, orders.length, positions.length])

  const loadSchedules = useCallback(async () => {
    setSchedLoading(true)
    try {
      const r = await listSchedules()
      if (r.success && Array.isArray(r.schedules)) setSchedules(r.schedules)
    } catch { /* silent */ }
    finally { setSchedLoading(false) }
  }, [])

  const toggleSched = useCallback(async (s: Schedule) => {
    try {
      if (s.is_active) await pauseSchedule(s.id); else await resumeSchedule(s.id)
      setSchedules(prev => prev.map(x => x.id === s.id ? { ...x, is_active: !x.is_active } : x))
    } catch { /* silent */ }
  }, [])

  const triggerSched = useCallback(async (id: string) => {
    try { await triggerScheduleNow(id); addAlert('SIGNAL', 'LOW', 'Schedule Triggered', 'Manual trigger initiated') }
    catch { /* silent */ }
  }, [addAlert])

  const loadLogs = useCallback(async (id: string) => {
    try {
      const r = await getScheduleLogs(id, { limit: 5 })
      if (r.success && Array.isArray(r.executions)) setSchedLogs(prev => ({ ...prev, [id]: r.executions }))
    } catch { /* silent */ }
  }, [])

  useEffect(() => { loadSchedules() }, [loadSchedules])

  // ── Render ──

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AppSidebar active={nav} setActive={setNav} collapsed={collapsed} setCollapsed={setCollapsed} />
      <AppHeader pnl={pnl} alertCount={alerts.length} onAlertClick={() => setAlertsOpen(true)} collapsed={collapsed} />

      <main className={`pt-14 min-h-screen transition-all duration-200 ${collapsed ? 'ml-16' : 'ml-56'}`}>
        <div className="p-4">
          {error && (
            <div className="mb-4 p-3 rounded-sm bg-red-500/10 border border-red-500/30 flex items-center justify-between">
              <div className="flex items-center gap-2"><RiErrorWarningLine className="text-red-400" /><span className="text-xs text-red-400">{error}</span></div>
              <button onClick={() => setError(null)} className="text-red-400 hover:text-red-300"><RiCloseLine /></button>
            </div>
          )}

          {nav === 'dashboard' && <DashboardScreen signals={signals} positions={positions} orders={orders} alerts={alerts} onRunResearch={runResearch} researchLoading={researchLoading} portfolioPnL={pnl} onNavigate={setNav} />}
          {nav === 'signals' && <SignalsScreen signals={signals} onExecuteSignal={executeSignal} executeLoading={execLoading} />}
          {nav === 'positions' && <PositionsScreen positions={positions} orders={orders} onRefresh={refreshPositions} loading={posLoading} />}
          {nav === 'analytics' && <AnalyticsScreen data={analytics} onRun={runAnalytics} loading={anaLoading} />}
          {nav === 'settings' && <SettingsScreen settings={settings} setSettings={setSettings} schedules={schedules} schedulesLoading={schedLoading} onToggleSched={toggleSched} onTriggerSched={triggerSched} schedLogs={schedLogs} onLoadLogs={loadLogs} />}
        </div>
      </main>

      <AlertsPanel open={alertsOpen} onClose={() => setAlertsOpen(false)} alerts={alerts} onRefresh={refreshAlerts} loading={alertLoading} />
    </div>
  )
}
