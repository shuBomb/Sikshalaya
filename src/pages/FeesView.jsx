import { useState, useEffect, useCallback } from 'react'
import {
  Calendar,
  DollarSign,
  Layers,
  Settings,
  User,
  Plus,
  Copy,
  Archive,
  Trash2,
  CheckCircle,
  AlertTriangle,
  History,
  ArrowRight,
  TrendingUp,
  Save,
  ChevronRight,
  RefreshCw,
  Info,
  Clock,
  Search,
  FileText,
  Check,
  X,
  Percent
} from 'lucide-react'
import { fees as feesApi, classes as classesApi, students as studentsApi } from '../api'

const C = {
  blue: '#2563EB',
  green: '#10B981',
  yellow: '#F59E0B',
  red: '#EF4444',
  bg: '#F8FAFC',
  ink: '#1E293B',
  muted: '#94A3B8',
  lineFaint: '#E2E8F0',
  white: '#FFFFFF',
}

export default function FeesView() {
  const [activeTab, setActiveTab] = useState('dashboard')

  // Shared Data States
  const [academicYears, setAcademicYears] = useState([])
  const [feeHeads, setFeeHeads] = useState([])
  const [classes, setClasses] = useState([])
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Toast / Status Messager helpers
  const triggerSuccess = useCallback((msg) => {
    setSuccessMsg(msg)
    setErrorMsg('')
    setTimeout(() => setSuccessMsg(''), 4000)
  }, [])
  
  const triggerError = useCallback((msg) => {
    setErrorMsg(msg)
    setSuccessMsg('')
    setTimeout(() => setErrorMsg(''), 5000)
  }, [])

  // Load basic configurations
  const loadConfig = useCallback(async () => {
    setLoading(true)
    try {
      const [ayRes, fhRes, clRes] = await Promise.all([
        feesApi.getAcademicYears(),
        feesApi.getHeads(),
        classesApi.list()
      ])
      if (ayRes.data.success) setAcademicYears(ayRes.data.data || [])
      if (fhRes.data.success) setFeeHeads(fhRes.data.data || [])
      if (clRes.data.success) setClasses(clRes.data.data || [])
    } catch (err) {
      console.error(err)
      triggerError('Failed to load initial configurations.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadConfig()
  }, [loadConfig])

  // --- RENDERING TABS ---
  return (
    <div style={{ padding: 24, fontFamily: 'Inter, sans-serif', background: C.bg, minHeight: '100vh' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <div style={{ fontSize: 11, color: C.muted, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
            Administration
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: C.ink, margin: 0, letterSpacing: '-0.02em' }}>
            Fee Management
          </h1>
        </div>
        <button
          onClick={loadConfig}
          disabled={loading}
          style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 8,
            border: `1.5px solid ${C.lineFaint}`, background: C.white, color: C.ink,
            fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s'
          }}
        >
          <RefreshCw size={14} className={loading ? 'spin' : ''} /> Refresh Data
        </button>
      </div>

      {/* Message Banners */}
      {successMsg && (
        <div style={{ padding: '12px 16px', background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: 8, color: '#065F46', fontSize: 14, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <CheckCircle size={16} /> {successMsg}
        </div>
      )}
      {errorMsg && (
        <div style={{ padding: '12px 16px', background: '#FEF2F2', border: '1px solid #FEE2E2', borderRadius: 8, color: '#991B1B', fontSize: 14, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <AlertTriangle size={16} /> {errorMsg}
        </div>
      )}

      {/* Tab Navigation */}
      <div style={{ display: 'flex', borderBottom: `1.5px solid ${C.lineFaint}`, gap: 24, marginBottom: 24 }}>
        {[
          { id: 'dashboard', label: 'Dashboard', icon: <TrendingUp size={16} /> },
          { id: 'finance', label: 'Finance (Payments)', icon: <DollarSign size={16} /> },
          { id: 'receipts', label: 'Receipts', icon: <FileText size={16} /> },
          { id: 'academic-years', label: 'Academic Years', icon: <Calendar size={16} /> },
          { id: 'fee-heads', label: 'Fee Heads', icon: <DollarSign size={16} /> },
          { id: 'fee-structures', label: 'Fee Structures', icon: <Layers size={16} /> },
          { id: 'assignments', label: 'Class Assignments', icon: <Settings size={16} /> },
          { id: 'student-profiles', label: 'Student Override Profiles', icon: <User size={16} /> }
        ].map(tab => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id); setErrorMsg(''); setSuccessMsg('') }}
              style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: '12px 4px', fontSize: 14,
                fontWeight: isActive ? 700 : 500, color: isActive ? C.blue : C.muted,
                border: 'none', borderBottom: isActive ? `2.5px solid ${C.blue}` : '2.5px solid transparent',
                background: 'none', cursor: 'pointer', transition: 'all 0.15s',
                marginBottom: -2
              }}
            >
              {tab.icon}
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Tab Content Components */}
      {activeTab === 'dashboard' && <DashboardTab academicYears={academicYears} feeHeads={feeHeads} triggerError={triggerError} />}
      {activeTab === 'finance' && <FinanceTab classes={classes} academicYears={academicYears} triggerSuccess={triggerSuccess} triggerError={triggerError} />}
      {activeTab === 'receipts' && <ReceiptsTab academicYears={academicYears} classes={classes} triggerSuccess={triggerSuccess} triggerError={triggerError} />}
      {activeTab === 'academic-years' && <AcademicYearsTab academicYears={academicYears} refresh={loadConfig} triggerSuccess={triggerSuccess} triggerError={triggerError} />}
      {activeTab === 'fee-heads' && <FeeHeadsTab feeHeads={feeHeads} refresh={loadConfig} triggerSuccess={triggerSuccess} triggerError={triggerError} />}
      {activeTab === 'fee-structures' && <FeeStructuresTab academicYears={academicYears} feeHeads={feeHeads} triggerSuccess={triggerSuccess} triggerError={triggerError} />}
      {activeTab === 'assignments' && <AssignmentsTab academicYears={academicYears} classes={classes} triggerSuccess={triggerSuccess} triggerError={triggerError} />}
      {activeTab === 'student-profiles' && <StudentProfilesTab classes={classes} academicYears={academicYears} triggerSuccess={triggerSuccess} triggerError={triggerError} />}

      <style>{`
        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  )
}

/* ───────────────────────────────────────────────────────────────────────────
   TAB: DASHBOARD
   ─────────────────────────────────────────────────────────────────────────── */
function DashboardTab({ academicYears, feeHeads, triggerError }) {
  const [metrics, setMetrics] = useState(null)
  const [loading, setLoading] = useState(false)

  const activeYear = academicYears.find(y => y.status === 'ACTIVE')

  useEffect(() => {
    async function loadMetrics() {
      setLoading(true)
      try {
        const res = await feesApi.getDashboardMetrics()
        if (res.data.success) {
          setMetrics(res.data.data)
        }
      } catch (err) {
        console.error(err)
        triggerError('Failed to load dashboard metrics.')
      } finally {
        setLoading(false)
      }
    }
    loadMetrics()
  }, [triggerError])

  if (loading || !metrics) {
    return <div style={{ color: C.muted, fontSize: 14 }}>Loading dashboard metrics...</div>
  }

  const {
    ayCount,
    headCount,
    structureCount,
    assignmentCount,
    classesWithoutAssignmentCount,
    studentsWithoutAssignmentCount,
    recentHistory = []
  } = metrics

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20 }}>
        {[
          { label: 'Active Year', value: activeYear ? activeYear.name : 'None Set', sub: 'Status: Active', color: C.blue },
          { label: 'Fee Heads', value: headCount, sub: 'Configured Heads', color: C.green },
          { label: 'Structures', value: structureCount, sub: 'Active Templates', color: C.yellow },
          { label: 'Assignments', value: assignmentCount, sub: 'Class/Student bindings', color: C.ink }
        ].map((card, i) => (
          <div key={i} style={{ padding: 20, background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, boxShadow: '0 4px 18px -4px rgba(148, 163, 184, 0.12)' }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', marginBottom: 6 }}>{card.label}</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: card.color }}>{card.value}</div>
            <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Warnings & Integrity Indicators */}
      {(classesWithoutAssignmentCount > 0 || studentsWithoutAssignmentCount > 0) && (
        <div style={{ padding: 20, background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 12, display: 'flex', gap: 16 }}>
          <AlertTriangle size={24} color={C.yellow} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <h4 style={{ margin: '0 0 6px 0', fontSize: 15, fontWeight: 700, color: '#92400E' }}>Configuration Warning</h4>
            <div style={{ fontSize: 13, color: '#B45309', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {classesWithoutAssignmentCount > 0 && (
                <span>⚠️ <strong>{classesWithoutAssignmentCount} Classes</strong> have no fee structure assigned for the active academic year. Students in these classes won't receive billing statements.</span>
              )}
              {studentsWithoutAssignmentCount > 0 && (
                <span>⚠️ <strong>{studentsWithoutAssignmentCount} Students</strong> do not have any active installments generated. Verify class or override assignments.</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Recent History Logs */}
      <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 20 }}>
        <h3 style={{ margin: '0 0 16px 0', fontSize: 16, fontWeight: 700, color: C.ink }}>Recent Assignments Audit History</h3>
        {recentHistory.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: C.muted, fontSize: 13 }}>No recent assignment history.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {recentHistory.map((log, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: C.bg, borderRadius: 8, fontSize: 13 }}>
                <div>
                  <span style={{ fontWeight: 600, color: C.ink }}>{log.StudentFinancialAccount?.Student?.name || 'Student'}</span>
                  <span style={{ color: C.muted, margin: '0 6px' }}>•</span>
                  <span style={{ padding: '2px 6px', borderRadius: 4, background: log.action === 'REPLACED' ? `${C.yellow}15` : `${C.green}15`, color: log.action === 'REPLACED' ? C.yellow : C.green, fontSize: 10, fontWeight: 700 }}>
                    {log.action}
                  </span>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>
                    Reason: {log.reason}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                  <div style={{ fontSize: 11, color: C.muted }}>Date: {log.effectiveDate}</div>
                  <div style={{ fontSize: 10, color: C.muted }}>By: {log.creator?.name || 'Admin'}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/* ───────────────────────────────────────────────────────────────────────────
   TAB: ACADEMIC YEARS
   ─────────────────────────────────────────────────────────────────────────── */
function AcademicYearsTab({ academicYears, refresh, triggerSuccess, triggerError }) {
  const [showAdd, setShowAdd] = useState(false)
  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [status, setStatus] = useState('DRAFT')
  const [submitting, setSubmitting] = useState(false)

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!name || !startDate || !endDate) return triggerError('Please fill in all fields.')
    setSubmitting(true)
    try {
      const res = await feesApi.createAcademicYear({ name, startDate, endDate, status })
      if (res.data.success) {
        triggerSuccess(`Academic Year ${name} created successfully!`)
        setShowAdd(false)
        setName('')
        setStartDate('')
        setEndDate('')
        setStatus('DRAFT')
        refresh()
      }
    } catch (err) {
      triggerError(err.response?.data?.message || 'Failed to create academic year.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleActivate = async (id, yearName) => {
    if (!confirm(`Are you sure you want to activate ${yearName}? This will close all other active academic years.`)) return
    try {
      const res = await feesApi.activateAcademicYear(id)
      if (res.data.success) {
        triggerSuccess(`Academic Year ${yearName} is now ACTIVE.`)
        refresh()
      }
    } catch (err) {
      triggerError(err.response?.data?.message || 'Failed to activate academic year.')
    }
  }

  const handleArchive = async (id, yearName) => {
    if (!confirm(`Are you sure you want to archive ${yearName}? Archived academic years cannot be set active.`)) return
    try {
      const res = await feesApi.archiveAcademicYear(id)
      if (res.data.success) {
        triggerSuccess(`Academic Year ${yearName} archived successfully.`)
        refresh()
      }
    } catch (err) {
      triggerError(err.response?.data?.message || 'Failed to archive academic year.')
    }
  }

  return (
    <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: C.ink }}>Academic Years Configuration</h3>
        <button
          onClick={() => setShowAdd(!showAdd)}
          style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8,
            background: C.blue, color: C.white, border: 'none', fontSize: 13, fontWeight: 600,
            cursor: 'pointer', transition: 'all 0.15s'
          }}
        >
          <Plus size={14} /> Add Academic Year
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} style={{ padding: 20, background: C.bg, borderRadius: 8, border: `1px solid ${C.lineFaint}`, marginBottom: 20 }}>
          <h4 style={{ margin: '0 0 12px 0', fontSize: 14, fontWeight: 700, color: C.ink }}>New Academic Year</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>NAME (e.g. 2026-27)</label>
              <input value={name} onChange={e => setName(e.target.value)} required style={{ width: '90%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>START DATE</label>
              <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} required style={{ width: '90%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>END DATE</label>
              <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} required style={{ width: '90%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>INITIAL STATUS</label>
              <select value={status} onChange={e => setStatus(e.target.value)} style={{ width: '95%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }}>
                <option value="DRAFT">DRAFT</option>
                <option value="ACTIVE">ACTIVE (Will close current active year)</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" onClick={() => setShowAdd(false)} style={{ padding: '8px 14px', borderRadius: 6, border: `1.5px solid ${C.lineFaint}`, background: C.white, fontSize: 13, cursor: 'pointer' }}>Cancel</button>
            <button type="submit" disabled={submitting} style={{ padding: '8px 14px', borderRadius: 6, border: 'none', background: C.blue, color: C.white, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              {submitting ? 'Creating...' : 'Create Year'}
            </button>
          </div>
        </form>
      )}

      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
        <thead>
          <tr style={{ background: C.bg, borderBottom: `1px solid ${C.lineFaint}`, fontSize: 11, color: C.muted, textTransform: 'uppercase' }}>
            <th style={{ padding: '12px 16px' }}>Year Name</th>
            <th style={{ padding: '12px 16px' }}>Start Date</th>
            <th style={{ padding: '12px 16px' }}>End Date</th>
            <th style={{ padding: '12px 16px' }}>Status</th>
            <th style={{ padding: '12px 16px', width: 180 }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {academicYears.length === 0 ? (
            <tr><td colSpan="5" style={{ padding: 24, textAlign: 'center', color: C.muted }}>No academic years configured.</td></tr>
          ) : (
            academicYears.map(year => {
              const badgeColor = year.status === 'ACTIVE' ? C.green : year.status === 'CLOSED' ? C.muted : year.status === 'ARCHIVED' ? C.red : C.blue
              return (
                <tr key={year.id} style={{ borderBottom: `1px solid ${C.lineFaint}`, fontSize: 13 }}>
                  <td style={{ padding: '12px 16px', fontWeight: 600, color: C.ink }}>{year.name}</td>
                  <td style={{ padding: '12px 16px', color: C.ink }}>{year.startDate}</td>
                  <td style={{ padding: '12px 16px', color: C.ink }}>{year.endDate}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ padding: '3px 8px', borderRadius: 4, fontSize: 10, fontWeight: 700, background: `${badgeColor}15`, color: badgeColor }}>
                      {year.status}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ display: 'flex', gap: 10 }}>
                      {year.status === 'DRAFT' && (
                        <button onClick={() => handleActivate(year.id, year.name)} style={{ border: 'none', background: `${C.green}15`, color: C.green, padding: '4px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>
                          Set Active
                        </button>
                      )}
                      {year.status !== 'ARCHIVED' && year.status !== 'ACTIVE' && (
                        <button onClick={() => handleArchive(year.id, year.name)} style={{ border: 'none', background: `${C.red}15`, color: C.red, padding: '4px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>
                          Archive
                        </button>
                      )}
                      {(year.status === 'ACTIVE' || year.status === 'ARCHIVED') && (
                        <span style={{ fontSize: 11, color: C.muted }}>Locked</span>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })
          )}
        </tbody>
      </table>
    </div>
  )
}

/* ───────────────────────────────────────────────────────────────────────────
   TAB: FEE HEADS
   ─────────────────────────────────────────────────────────────────────────── */
function FeeHeadsTab({ feeHeads, refresh, triggerSuccess, triggerError }) {
  const [showAdd, setShowAdd] = useState(false)
  const [name, setName] = useState('')
  const [displayOrder, setDisplayOrder] = useState(1)
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!name) return triggerError('Fee Head Name is required.')
    setSubmitting(true)
    try {
      const res = await feesApi.createHead({ name, displayOrder, description })
      if (res.data.success) {
        triggerSuccess(`Fee Head "${name}" created successfully!`)
        setShowAdd(false)
        setName('')
        setDisplayOrder(1)
        setDescription('')
        refresh()
      }
    } catch (err) {
      triggerError(err.response?.data?.message || 'Failed to create fee head.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id, headName) => {
    if (!confirm(`Are you sure you want to delete "${headName}"? This operation cannot be undone if structures depend on it.`)) return
    try {
      const res = await feesApi.deleteHead(id)
      if (res.data.success) {
        triggerSuccess(`Fee Head "${headName}" deleted.`)
        refresh()
      }
    } catch (err) {
      triggerError(err.response?.data?.message || 'Failed to delete fee head. It might be used by active structures.')
    }
  }

  return (
    <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: C.ink }}>Fee Heads (Ledger Categories)</h3>
        <button
          onClick={() => setShowAdd(!showAdd)}
          style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8,
            background: C.blue, color: C.white, border: 'none', fontSize: 13, fontWeight: 600,
            cursor: 'pointer', transition: 'all 0.15s'
          }}
        >
          <Plus size={14} /> Add Fee Head
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} style={{ padding: 20, background: C.bg, borderRadius: 8, border: `1px solid ${C.lineFaint}`, marginBottom: 20 }}>
          <h4 style={{ margin: '0 0 12px 0', fontSize: 14, fontWeight: 700, color: C.ink }}>New Fee Head</h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 2fr', gap: 16, marginBottom: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>FEE HEAD NAME</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Tuition Fee" required style={{ width: '90%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>DISPLAY ORDER</label>
              <input type="number" min="1" value={displayOrder} onChange={e => setDisplayOrder(parseInt(e.target.value) || 1)} required style={{ width: '80%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>DESCRIPTION</label>
              <input value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional details..." style={{ width: '95%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" onClick={() => setShowAdd(false)} style={{ padding: '8px 14px', borderRadius: 6, border: `1.5px solid ${C.lineFaint}`, background: C.white, fontSize: 13, cursor: 'pointer' }}>Cancel</button>
            <button type="submit" disabled={submitting} style={{ padding: '8px 14px', borderRadius: 6, border: 'none', background: C.blue, color: C.white, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              {submitting ? 'Creating...' : 'Save Head'}
            </button>
          </div>
        </form>
      )}

      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
        <thead>
          <tr style={{ background: C.bg, borderBottom: `1px solid ${C.lineFaint}`, fontSize: 11, color: C.muted, textTransform: 'uppercase' }}>
            <th style={{ padding: '12px 16px', width: 100 }}>Order</th>
            <th style={{ padding: '12px 16px' }}>Head Name</th>
            <th style={{ padding: '12px 16px' }}>Description</th>
            <th style={{ padding: '12px 16px', width: 100 }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {feeHeads.length === 0 ? (
            <tr><td colSpan="4" style={{ padding: 24, textAlign: 'center', color: C.muted }}>No fee heads defined yet.</td></tr>
          ) : (
            feeHeads.map(head => (
              <tr key={head.id} style={{ borderBottom: `1px solid ${C.lineFaint}`, fontSize: 13 }}>
                <td style={{ padding: '12px 16px', fontWeight: 600, color: C.muted }}>{head.displayOrder}</td>
                <td style={{ padding: '12px 16px', fontWeight: 700, color: C.ink }}>{head.name}</td>
                <td style={{ padding: '12px 16px', color: C.muted }}>{head.description || '—'}</td>
                <td style={{ padding: '12px 16px' }}>
                  <button onClick={() => handleDelete(head.id, head.name)} style={{ border: 'none', background: 'none', padding: 4, cursor: 'pointer', color: C.red }}>
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

/* ───────────────────────────────────────────────────────────────────────────
   TAB: FEE STRUCTURES & TEMPLATE BUILDER
   ─────────────────────────────────────────────────────────────────────────── */
function FeeStructuresTab({ academicYears, feeHeads, triggerSuccess, triggerError }) {
  const [structures, setStructures] = useState([])
  const [loading, setLoading] = useState(false)
  const [showBuilder, setShowBuilder] = useState(false)
  const [editingId, setEditingId] = useState(null)

  // Builder States
  const [name, setName] = useState('')
  const [academicYearId, setAcademicYearId] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState('')
  const [effectiveTo, setEffectiveTo] = useState('')
  const [items, setItems] = useState([]) // Array of { feeHeadId, amount }
  const [lateFeeRule, setLateFeeRule] = useState({ gracePeriodDays: 5, calculationType: 'FLAT', rateValue: 0.00, maxCap: 0.00 })
  const [installments, setInstallments] = useState([]) // Array of { sequence, name, percentage, dueDate }

  const loadStructures = useCallback(async () => {
    setLoading(true)
    try {
      const res = await feesApi.getStructures()
      if (res.data.success) {
        setStructures(res.data.data || [])
      }
    } catch (err) {
      triggerError('Failed to fetch fee structures.')
    } finally {
      setLoading(false)
    }
  }, [triggerError])

  useEffect(() => {
    loadStructures()
  }, [loadStructures])

  const openNewBuilder = () => {
    const activeYear = academicYears.find(y => y.status === 'ACTIVE')
    setName('')
    setAcademicYearId(activeYear ? activeYear.id : '')
    setEffectiveFrom('')
    setEffectiveTo('')
    setItems([{ feeHeadId: feeHeads[0]?.id || '', amount: '' }])
    setLateFeeRule({ gracePeriodDays: 5, calculationType: 'FLAT', rateValue: 0.00, maxCap: 0.00 })
    setInstallments([{ sequence: 1, name: 'Term 1', percentage: 100, dueDate: '' }])
    setEditingId(null)
    setShowBuilder(true)
  }

  const openEditBuilder = (struct) => {
    setName(struct.name)
    setAcademicYearId(struct.academicYearId)
    setEffectiveFrom(struct.effectiveFrom || '')
    setEffectiveTo(struct.effectiveTo || '')
    setItems(struct.items?.map(i => ({ feeHeadId: i.feeHeadId, amount: i.amount })) || [])
    setLateFeeRule(struct.lateFeeRule || { gracePeriodDays: 5, calculationType: 'FLAT', rateValue: 0.00, maxCap: 0.00 })
    setInstallments(struct.installmentSchedule || [])
    setEditingId(struct.id)
    setShowBuilder(true)
  }

  const handleDuplicate = async (id, structName) => {
    try {
      const res = await feesApi.duplicateStructure(id)
      if (res.data.success) {
        triggerSuccess(`Structure "${structName}" copied to new draft.`)
        loadStructures()
      }
    } catch (err) {
      triggerError('Failed to duplicate fee structure.')
    }
  }

  const handleArchive = async (id, structName) => {
    if (!window.confirm(`Are you sure you want to archive "${structName}"? This will lock it and prevent any new assignments.`)) return
    try {
      const res = await feesApi.archiveStructure(id)
      if (res.data.success) {
        triggerSuccess(`Structure "${structName}" archived.`)
        loadStructures()
      }
    } catch (err) {
      triggerError('Failed to archive fee structure.')
    }
  }

  const handleActivate = async (id, structName) => {
    if (!window.confirm(`Are you sure you want to activate "${structName}"? This will archive any previous active version and lock it from further edits.`)) return
    try {
      const res = await feesApi.updateStructure(id, { status: 'ACTIVE' })
      if (res.data.success) {
        triggerSuccess(`Structure "${structName}" activated.`)
        loadStructures()
      }
    } catch (err) {
      triggerError(err.response?.data?.message || 'Failed to activate fee structure.')
    }
  }

  // Builder Item Row Helper
  const addItemRow = () => setItems(prev => [...prev, { feeHeadId: feeHeads[0]?.id || '', amount: '' }])
  const removeItemRow = (idx) => setItems(prev => prev.filter((_, i) => i !== idx))
  const updateItemRow = (idx, key, val) => setItems(prev => prev.map((item, i) => i === idx ? { ...item, [key]: val } : item))

  // Builder Installment Row Helper
  const addInstallmentRow = () => setInstallments(prev => [...prev, { sequence: prev.length + 1, name: `Term ${prev.length + 1}`, percentage: 0, dueDate: '' }])
  const removeInstallmentRow = (idx) => setInstallments(prev => prev.filter((_, i) => i !== idx).map((inst, i) => ({ ...inst, sequence: i + 1 })))
  const updateInstallmentRow = (idx, key, val) => setInstallments(prev => prev.map((inst, i) => i === idx ? { ...inst, [key]: val } : inst))

  // Calculate sum of installment percentages
  const sumPercentage = installments.reduce((sum, inst) => sum + (parseFloat(inst.percentage) || 0), 0)

  const handleSaveBuilder = async (e) => {
    e.preventDefault()
    if (!name) return triggerError('Structure Name is required.')
    if (sumPercentage !== 100) return triggerError(`Installment percentages must sum to exactly 100% (Current sum: ${sumPercentage}%).`)

    // Format amounts
    const formattedItems = items.map(it => ({ feeHeadId: parseInt(it.feeHeadId), amount: parseFloat(it.amount) || 0.00 }))
    const formattedInstallments = installments.map(inst => ({
      sequence: parseInt(inst.sequence),
      name: inst.name,
      percentage: parseFloat(inst.percentage) || 0,
      dueDate: inst.dueDate
    }))

    const payload = {
      name,
      academicYearId: parseInt(academicYearId),
      effectiveFrom,
      effectiveTo: effectiveTo || null,
      items: formattedItems,
      lateFeeRule,
      installmentSchedule: formattedInstallments
    }

    try {
      let res
      if (editingId) {
        // Save updates (creates new version if active, or saves directly if draft)
        res = await feesApi.updateStructure(editingId, payload)
      } else {
        res = await feesApi.createStructure(payload)
      }
      if (res.data.success) {
        triggerSuccess(editingId ? 'Structure updated/versioned successfully!' : 'Fee structure created!')
        setShowBuilder(false)
        loadStructures()
      }
    } catch (err) {
      triggerError(err.response?.data?.message || 'Failed to save fee structure.')
    }
  }

  if (showBuilder) {
    return (
      <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 24 }}>
        <h3 style={{ margin: '0 0 20px 0', fontSize: 18, fontWeight: 800, color: C.ink }}>
          {editingId ? 'Edit / Version Fee Structure' : 'Create Reusable Fee Structure Template'}
        </h3>

        <form onSubmit={handleSaveBuilder}>
          {/* Header Row */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: 16, marginBottom: 24 }}>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>TEMPLATE NAME</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Grade 10 Standard Fee" required style={{ width: '90%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>ACADEMIC YEAR</label>
              <select value={academicYearId} onChange={e => setAcademicYearId(e.target.value)} required style={{ width: '95%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }}>
                <option value="">Select Year</option>
                {academicYears.map(ay => (
                  <option key={ay.id} value={ay.id}>{ay.name} ({ay.status})</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>EFFECTIVE FROM</label>
              <input type="date" value={effectiveFrom} onChange={e => setEffectiveFrom(e.target.value)} required style={{ width: '90%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>EFFECTIVE TO (OPTIONAL)</label>
              <input type="date" value={effectiveTo} onChange={e => setEffectiveTo(e.target.value)} style={{ width: '90%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: 24, marginBottom: 24 }}>
            {/* Column A: Items Configuration */}
            <div style={{ padding: 16, background: C.bg, borderRadius: 8, border: `1px solid ${C.lineFaint}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: C.ink }}>Structure Head Items</h4>
                <button type="button" onClick={addItemRow} style={{ background: 'none', border: 'none', color: C.blue, fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Plus size={14} /> Add Head
                </button>
              </div>

              {items.map((row, idx) => (
                <div key={idx} style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                  <select value={row.feeHeadId} onChange={e => updateItemRow(idx, 'feeHeadId', e.target.value)} required style={{ flex: 2, padding: '6px 10px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }}>
                    <option value="">Select Head</option>
                    {feeHeads.map(fh => (
                      <option key={fh.id} value={fh.id}>{fh.name}</option>
                    ))}
                  </select>
                  <input type="number" min="0" step="0.01" value={row.amount} onChange={e => updateItemRow(idx, 'amount', e.target.value)} placeholder="Amount (₹)" required style={{ flex: 1, padding: '6px 10px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
                  {items.length > 1 && (
                    <button type="button" onClick={() => removeItemRow(idx)} style={{ border: 'none', background: 'none', color: C.red, cursor: 'pointer' }}>
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12, fontWeight: 700, fontSize: 14, color: C.ink }}>
                Total Annual Fees: ₹{items.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0).toFixed(2)}
              </div>
            </div>

            {/* Column B: Late Fee Rules */}
            <div style={{ padding: 16, background: C.bg, borderRadius: 8, border: `1px solid ${C.lineFaint}` }}>
              <h4 style={{ margin: '0 0 12px 0', fontSize: 13, fontWeight: 700, color: C.ink }}>Late Fee Fine Configuration</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 10, fontWeight: 600, color: C.muted, marginBottom: 4 }}>GRACE PERIOD (DAYS)</label>
                  <input type="number" min="0" value={lateFeeRule.gracePeriodDays} onChange={e => setLateFeeRule(prev => ({ ...prev, gracePeriodDays: parseInt(e.target.value) || 0 }))} style={{ width: '90%', padding: '6px 10px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 10, fontWeight: 600, color: C.muted, marginBottom: 4 }}>CALCULATION TYPE</label>
                    <select value={lateFeeRule.calculationType} onChange={e => setLateFeeRule(prev => ({ ...prev, calculationType: e.target.value }))} style={{ width: '90%', padding: '6px 10px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }}>
                      <option value="FLAT">Flat Amount / Day</option>
                      <option value="PERCENTAGE">Percentage of Due / Day</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 10, fontWeight: 600, color: C.muted, marginBottom: 4 }}>RATE (₹ or %)</label>
                    <input type="number" min="0" step="0.01" value={lateFeeRule.rateValue} onChange={e => setLateFeeRule(prev => ({ ...prev, rateValue: parseFloat(e.target.value) || 0.00 }))} style={{ width: '90%', padding: '6px 10px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
                  </div>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 10, fontWeight: 600, color: C.muted, marginBottom: 4 }}>MAX CAP LIMIT FINE (₹)</label>
                  <input type="number" min="0" step="0.01" value={lateFeeRule.maxCap} onChange={e => setLateFeeRule(prev => ({ ...prev, maxCap: parseFloat(e.target.value) || 0.00 }))} style={{ width: '90%', padding: '6px 10px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
                </div>
              </div>
            </div>
          </div>

          {/* Installment Scheduler Configurator */}
          <div style={{ padding: 16, background: C.bg, borderRadius: 8, border: `1px solid ${C.lineFaint}`, marginBottom: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: C.ink }}>Installment Snapshot Schedules</h4>
                <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>Define due dates and percentage splits (Must total 100%).</div>
              </div>
              <button type="button" onClick={addInstallmentRow} style={{ background: 'none', border: 'none', color: C.blue, fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                <Plus size={14} /> Add Installment
              </button>
            </div>

            {installments.map((inst, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '80px 2fr 1fr 2fr 40px', gap: 16, alignItems: 'center', marginBottom: 8 }}>
                <div style={{ fontSize: 13, color: C.muted, fontWeight: 600 }}>Seq #{inst.sequence}</div>
                <input value={inst.name} onChange={e => updateInstallmentRow(idx, 'name', e.target.value)} placeholder="e.g. Q1 / Term 1" required style={{ padding: '6px 10px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
                <input type="number" min="0" max="100" value={inst.percentage} onChange={e => updateInstallmentRow(idx, 'percentage', e.target.value)} placeholder="Split (%)" required style={{ padding: '6px 10px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
                <input type="date" value={inst.dueDate} onChange={e => updateInstallmentRow(idx, 'dueDate', e.target.value)} required style={{ padding: '6px 10px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
                {installments.length > 1 && (
                  <button type="button" onClick={() => removeInstallmentRow(idx)} style={{ border: 'none', background: 'none', color: C.red, cursor: 'pointer' }}>
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, borderTop: `1px solid ${C.lineFaint}`, paddingTop: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Info size={14} color={sumPercentage === 100 ? C.green : C.red} />
                <span style={{ fontSize: 13, fontWeight: 700, color: sumPercentage === 100 ? C.green : C.red }}>
                  Current Total Split: {sumPercentage}% {sumPercentage !== 100 && `(needs ${100 - sumPercentage}% deviation)`}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" onClick={() => setShowBuilder(false)} style={{ padding: '10px 20px', borderRadius: 8, border: `1.5px solid ${C.lineFaint}`, background: C.white, fontSize: 14, cursor: 'pointer', fontWeight: 600 }}>Cancel</button>
            <button type="submit" style={{ padding: '10px 24px', borderRadius: 8, border: 'none', background: C.blue, color: C.white, fontSize: 14, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Save size={16} /> Save Template
            </button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: C.ink }}>Fee Structure Templates</h3>
        <button
          onClick={openNewBuilder}
          style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8,
            background: C.blue, color: C.white, border: 'none', fontSize: 13, fontWeight: 600,
            cursor: 'pointer', transition: 'all 0.15s'
          }}
        >
          <Plus size={14} /> Create Structure Template
        </button>
      </div>

      {loading ? (
        <div style={{ padding: 30, color: C.muted, textAlign: 'center' }}>Loading structures...</div>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: C.bg, borderBottom: `1px solid ${C.lineFaint}`, fontSize: 11, color: C.muted, textTransform: 'uppercase' }}>
              <th style={{ padding: '12px 16px' }}>Name</th>
              <th style={{ padding: '12px 16px' }}>Academic Year</th>
              <th style={{ padding: '12px 16px' }}>Version</th>
              <th style={{ padding: '12px 16px' }}>Status</th>
              <th style={{ padding: '12px 16px' }}>Annual Fee</th>
              <th style={{ padding: '12px 16px', width: 220 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {structures.length === 0 ? (
              <tr><td colSpan="6" style={{ padding: 24, textAlign: 'center', color: C.muted }}>No structures found.</td></tr>
            ) : (
              structures.map(struct => {
                const totalAmt = struct.items?.reduce((sum, i) => sum + parseFloat(i.amount || 0), 0) || 0
                const badgeColor = struct.status === 'ACTIVE' ? C.green : struct.status === 'DRAFT' ? C.blue : C.red
                return (
                  <tr key={struct.id} style={{ borderBottom: `1px solid ${C.lineFaint}`, fontSize: 13 }}>
                    <td style={{ padding: '12px 16px', fontWeight: 700, color: C.ink }}>{struct.name}</td>
                    <td style={{ padding: '12px 16px', color: C.ink }}>{struct.academicYear?.name || '—'}</td>
                    <td style={{ padding: '12px 16px', fontWeight: 600, color: C.muted }}>v{struct.version}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ padding: '3px 8px', borderRadius: 4, fontSize: 10, fontWeight: 700, background: `${badgeColor}15`, color: badgeColor }}>
                        {struct.status}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', fontWeight: 700, color: C.blue }}>₹{totalAmt.toFixed(2)}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', gap: 10 }}>
                        {struct.status === 'DRAFT' && (
                          <button onClick={() => handleActivate(struct.id, struct.name)} style={{ border: 'none', background: `${C.green}15`, color: C.green, padding: '4px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 2 }}>
                            <CheckCircle size={11} /> Activate
                          </button>
                        )}
                        <button onClick={() => openEditBuilder(struct)} style={{ border: 'none', background: `${C.blue}15`, color: C.blue, padding: '4px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>
                          Edit
                        </button>
                        <button onClick={() => handleDuplicate(struct.id, struct.name)} style={{ border: 'none', background: `${C.yellow}15`, color: C.yellow, padding: '4px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 2 }}>
                          <Copy size={11} /> Copy
                        </button>
                        {struct.status !== 'ARCHIVED' && (
                          <button onClick={() => handleArchive(struct.id, struct.name)} style={{ border: 'none', background: `${C.red}15`, color: C.red, padding: '4px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>
                            Archive
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      )}
    </div>
  )
}

/* ───────────────────────────────────────────────────────────────────────────
   TAB: CLASS ASSIGNMENTS
   ─────────────────────────────────────────────────────────────────────────── */
function AssignmentsTab({ academicYears, classes, triggerSuccess, triggerError }) {
  const [structures, setStructures] = useState([])
  const [activeAssignments, setActiveAssignments] = useState([])
  const [loading, setLoading] = useState(false)

  // Form States
  const [classId, setClassId] = useState('')
  const [feeStructureId, setFeeStructureId] = useState('')
  const [academicYearId, setAcademicYearId] = useState('')
  const [remarks, setRemarks] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const loadAssignments = useCallback(async () => {
    setLoading(true)
    try {
      const [structRes, ayRes] = await Promise.all([
        feesApi.getStructures(),
        feesApi.getAcademicYears()
      ])
      // Only keep active structures
      const activeStructs = (structRes.data.data || []).filter(s => s.status === 'ACTIVE')
      setStructures(activeStructs)

      const activeAy = (ayRes.data.data || []).find(y => y.status === 'ACTIVE')
      if (activeAy) {
        setAcademicYearId(activeAy.id)
      }

      // Load assignments for all classes
      const listPromises = classes.map(c => feesApi.getClassAssignment(c.id).catch(() => null))
      const results = await Promise.all(listPromises)
      const validAssignments = results
        .filter(r => r && r.data.success && r.data.data)
        .map((r, idx) => ({
          ...r.data.data,
          className: classes.find(c => c.id === r.data.data.classId)?.name || 'Class'
        }))
      setActiveAssignments(validAssignments)
    } catch (err) {
      triggerError('Failed to load assignments.')
    } finally {
      setLoading(false)
    }
  }, [classes, triggerError])

  useEffect(() => {
    loadAssignments()
  }, [loadAssignments])

  const handleAssign = async (e) => {
    e.preventDefault()
    if (!classId || !feeStructureId || !academicYearId) return triggerError('Please fill in all fields.')
    setSubmitting(true)
    try {
      const res = await feesApi.createAssignment({
        assignmentType: 'CLASS',
        classId: parseInt(classId),
        feeStructureId: parseInt(feeStructureId),
        academicYearId: parseInt(academicYearId),
        remarks
      })
      if (res.data.success) {
        triggerSuccess('Fee structure assigned successfully. Generation initiated in the background.')
        setClassId('')
        setFeeStructureId('')
        setRemarks('')
        loadAssignments()
      }
    } catch (err) {
      triggerError(err.response?.data?.message || 'Failed to assign fee structure.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleClose = async (id, className) => {
    if (!confirm(`Are you sure you want to CLOSE this assignment for ${className}? Installments that have already been collected will remain, but active bills will stop snapshot updates.`)) return
    try {
      const res = await feesApi.closeAssignment(id)
      if (res.data.success) {
        triggerSuccess(`Closed assignment for ${className}.`)
        loadAssignments()
      }
    } catch (err) {
      triggerError('Failed to close assignment.')
    }
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 24 }}>
      {/* Assign Form Card */}
      <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 20, height: 'fit-content' }}>
        <h3 style={{ margin: '0 0 16px 0', fontSize: 15, fontWeight: 700, color: C.ink }}>New Class Assignment</h3>
        <form onSubmit={handleAssign}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>SELECT CLASS</label>
              <select value={classId} onChange={e => setClassId(e.target.value)} required style={{ width: '100%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }}>
                <option value="">Select Class</option>
                {classes.map(c => (
                  <option key={c.id} value={c.id}>{c.name} {c.section}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>SELECT ACTIVE FEE TEMPLATE</label>
              <select value={feeStructureId} onChange={e => setFeeStructureId(e.target.value)} required style={{ width: '100%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }}>
                <option value="">Select Template</option>
                {structures.map(s => (
                  <option key={s.id} value={s.id}>{s.name} (v{s.version})</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>ACADEMIC YEAR</label>
              <select value={academicYearId} onChange={e => setAcademicYearId(e.target.value)} required style={{ width: '100%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }}>
                <option value="">Select Year</option>
                {academicYears.map(ay => (
                  <option key={ay.id} value={ay.id}>{ay.name} ({ay.status})</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>REMARKS / AUDIT NOTE</label>
              <textarea value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Add remarks..." rows="3" style={{ width: '92%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13, fontFamily: 'inherit' }} />
            </div>

            <button type="submit" disabled={submitting} style={{ padding: '10px 16px', borderRadius: 8, border: 'none', background: C.blue, color: C.white, fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyCentent: 'center', gap: 6, width: '100%', justifyContent: 'center' }}>
              {submitting ? 'Assigning...' : 'Assign Fee Structure'}
            </button>
          </div>
        </form>
      </div>

      {/* Assignments List */}
      <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 20 }}>
        <h3 style={{ margin: '0 0 16px 0', fontSize: 16, fontWeight: 700, color: C.ink }}>Active Class Assignments</h3>
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center', color: C.muted }}>Loading active mappings...</div>
        ) : activeAssignments.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: C.muted, fontSize: 13 }}>No active class-level assignments exist.</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: C.bg, borderBottom: `1px solid ${C.lineFaint}`, fontSize: 11, color: C.muted, textTransform: 'uppercase' }}>
                <th style={{ padding: '12px 16px' }}>Class</th>
                <th style={{ padding: '12px 16px' }}>Assigned Template</th>
                <th style={{ padding: '12px 16px' }}>Effective Date</th>
                <th style={{ padding: '12px 16px' }}>Remarks</th>
                <th style={{ padding: '12px 16px', width: 120 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {activeAssignments.map(assign => (
                <tr key={assign.id} style={{ borderBottom: `1px solid ${C.lineFaint}`, fontSize: 13 }}>
                  <td style={{ padding: '12px 16px', fontWeight: 700, color: C.ink }}>{assign.className}</td>
                  <td style={{ padding: '12px 16px', color: C.ink }}>
                    {assign.feeStructure?.name} <span style={{ fontSize: 11, color: C.muted }}>(v{assign.feeStructure?.version})</span>
                  </td>
                  <td style={{ padding: '12px 16px', color: C.muted }}>{assign.effectiveDate}</td>
                  <td style={{ padding: '12px 16px', color: C.muted, fontSize: 12 }}>{assign.remarks || '—'}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <button onClick={() => handleClose(assign.id, assign.className)} style={{ border: 'none', background: `${C.red}15`, color: C.red, padding: '4px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>
                      Close
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

/* ───────────────────────────────────────────────────────────────────────────
   TAB: STUDENT OVERRIDE PROFILES
   ─────────────────────────────────────────────────────────────────────────── */
function StudentProfilesTab({ classes, academicYears, triggerSuccess, triggerError }) {
  const [selectedClassId, setSelectedClassId] = useState('')
  const [students, setStudents] = useState([])
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [profileData, setProfileData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [activeStructures, setActiveStructures] = useState([])

  // Override Form States
  const [showOverrideForm, setShowOverrideForm] = useState(false)
  const [overrideStructureId, setOverrideStructureId] = useState('')
  const [overrideAcademicYearId, setOverrideAcademicYearId] = useState('')
  const [overrideRemarks, setOverrideRemarks] = useState('')
  const [submittingOverride, setSubmittingOverride] = useState(false)

  // Fetch students when class changes
  useEffect(() => {
    if (!selectedClassId) {
      setStudents([])
      setSelectedStudentId('')
      setProfileData(null)
      return
    }
    async function loadStudents() {
      try {
        const res = await studentsApi.list({ classId: selectedClassId })
        setStudents(res.data.data || [])
      } catch (err) {
        triggerError('Failed to fetch students.')
      }
    }
    loadStudents()
  }, [selectedClassId, triggerError])

  // Fetch individual student fee details
  const fetchStudentProfile = useCallback(async (studentId) => {
    if (!studentId) return
    setLoading(true)
    try {
      const [pRes, sRes] = await Promise.all([
        feesApi.getStudentStructure(studentId),
        feesApi.getStructures()
      ])
      if (pRes.data.success) {
        setProfileData(pRes.data.data)
      }
      const activeStructs = (sRes.data.data || []).filter(s => s.status === 'ACTIVE')
      setActiveStructures(activeStructs)

      const activeAy = academicYears.find(y => y.status === 'ACTIVE')
      if (activeAy) {
        setOverrideAcademicYearId(activeAy.id)
      }
    } catch (err) {
      triggerError('Failed to load student fee profile.')
    } finally {
      setLoading(false)
    }
  }, [academicYears, triggerError])

  useEffect(() => {
    if (selectedStudentId) {
      fetchStudentProfile(selectedStudentId)
    }
  }, [selectedStudentId, fetchStudentProfile])

  const handleApplyOverride = async (e) => {
    e.preventDefault()
    if (!overrideStructureId || !overrideAcademicYearId) return triggerError('Please select structure and year.')
    setSubmittingOverride(true)
    try {
      const res = await feesApi.createAssignment({
        assignmentType: 'STUDENT',
        studentFinancialAccountId: profileData?.account?.id,
        feeStructureId: parseInt(overrideStructureId),
        academicYearId: parseInt(overrideAcademicYearId),
        remarks: overrideRemarks || 'Concession override applied'
      })
      if (res.data.success) {
        triggerSuccess('Student-specific fee override applied successfully. Re-generating installments in background.')
        setShowOverrideForm(false)
        setOverrideStructureId('')
        setOverrideRemarks('')
        fetchStudentProfile(selectedStudentId)
      }
    } catch (err) {
      triggerError(err.response?.data?.message || 'Failed to apply override.')
    } finally {
      setSubmittingOverride(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Search Header */}
      <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 20, display: 'flex', gap: 20 }}>
        <div style={{ flex: 1 }}>
          <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>1. FILTER BY CLASS</label>
          <select value={selectedClassId} onChange={e => setSelectedClassId(e.target.value)} style={{ width: '100%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }}>
            <option value="">Select Class</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>{c.name} {c.section}</option>
            ))}
          </select>
        </div>
        <div style={{ flex: 2 }}>
          <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>2. SELECT STUDENT</label>
          <select value={selectedStudentId} onChange={e => setSelectedStudentId(e.target.value)} disabled={!selectedClassId} style={{ width: '100%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }}>
            <option value="">Select Student</option>
            {students.map(s => (
              <option key={s.id} value={s.id}>{s.name} (Roll: {s.rollNo || '—'})</option>
            ))}
          </select>
        </div>
      </div>

      {loading && <div style={{ color: C.muted, textAlign: 'center', padding: 24 }}>Loading student profile details...</div>}

      {profileData && !loading && (
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 24 }}>
          {/* Timeline of Installments */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Student Card Summary */}
            <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: C.ink }}>{students.find(s => String(s.id) === String(selectedStudentId))?.name}</h3>
                <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>
                  Financial Account: <strong>{profileData.account?.accountNumber}</strong>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {profileData.isOverride ? (
                  <span style={{ padding: '4px 10px', borderRadius: 6, fontSize: 11, fontWeight: 700, background: `${C.yellow}15`, color: C.yellow, border: `1px solid ${C.yellow}30` }}>
                    ⚠️ Student Override Active
                  </span>
                ) : (
                  <span style={{ padding: '4px 10px', borderRadius: 6, fontSize: 11, fontWeight: 700, background: `${C.green}15`, color: C.green, border: `1px solid ${C.green}30` }}>
                    Class Standard Template
                  </span>
                )}
                {!showOverrideForm && (
                  <button onClick={() => setShowOverrideForm(true)} style={{ padding: '6px 12px', border: 'none', background: C.blue, color: C.white, fontSize: 12, fontWeight: 600, borderRadius: 6, cursor: 'pointer' }}>
                    Apply Concession Override
                  </button>
                )}
              </div>
            </div>

            {/* Installments Breakdown */}
            <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 20 }}>
              <h3 style={{ margin: '0 0 16px 0', fontSize: 15, fontWeight: 700, color: C.ink }}>Scheduled Installment Snapshots</h3>
              {profileData.installments?.length === 0 ? (
                <div style={{ padding: 24, color: C.muted, fontSize: 13, textAlign: 'center' }}>No installment schedules generated. Make sure class has a fee template assigned.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {Object.entries((profileData.installments || []).reduce((acc, inst) => {
                    acc[inst.installmentName] = acc[inst.installmentName] || [];
                    acc[inst.installmentName].push(inst);
                    return acc;
                  }, {})).map(([termName, termInsts], idx) => {
                    const totalTermAmount = termInsts.reduce((sum, inst) => sum + parseFloat(inst.plannedAmount || 0), 0);
                    return (
                      <div key={idx} style={{ background: C.bg, borderRadius: 8, border: `1px solid ${C.lineFaint}`, overflow: 'hidden' }}>
                        <div style={{ padding: '12px 16px', borderBottom: `1px solid ${C.lineFaint}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC' }}>
                          <div>
                            <div style={{ fontSize: 14, fontWeight: 700, color: C.ink }}>{termName}</div>
                            <div style={{ fontSize: 12, color: C.muted }}>Due: {termInsts[0]?.dueDate} | Snapshot v{termInsts[0]?.structureVersion}</div>
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 800, color: C.blue }}>
                            ₹{totalTermAmount.toFixed(2)}
                          </div>
                        </div>
                        <div style={{ padding: '8px 16px' }}>
                          {termInsts.map((inst, i) => (
                            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13 }}>
                              <span style={{ color: C.muted }}>{inst.feeHeadName}</span>
                              <span style={{ color: C.ink, fontWeight: 600 }}>₹{parseFloat(inst.plannedAmount || 0).toFixed(2)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right sidebar: Assignment History & Overrides */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {showOverrideForm && (
              <div style={{ background: C.white, borderRadius: 12, border: `1.5px solid ${C.yellow}50`, padding: 20 }}>
                <h3 style={{ margin: '0 0 16px 0', fontSize: 15, fontWeight: 700, color: C.ink }}>Apply Scholarship / Override</h3>
                <form onSubmit={handleApplyOverride}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 10, fontWeight: 600, color: C.muted, marginBottom: 6 }}>SELECT EXCLUSIVE OVERRIDE TEMPLATE</label>
                      <select value={overrideStructureId} onChange={e => setOverrideStructureId(e.target.value)} required style={{ width: '100%', padding: '6px 10px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }}>
                        <option value="">Select Template</option>
                        {activeStructures.map(s => (
                          <option key={s.id} value={s.id}>{s.name} (v{s.version})</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 10, fontWeight: 600, color: C.muted, marginBottom: 6 }}>ACADEMIC YEAR</label>
                      <select value={overrideAcademicYearId} onChange={e => setOverrideAcademicYearId(e.target.value)} required style={{ width: '100%', padding: '6px 10px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }}>
                        <option value="">Select Year</option>
                        {academicYears.map(ay => (
                          <option key={ay.id} value={ay.id}>{ay.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 10, fontWeight: 600, color: C.muted, marginBottom: 6 }}>REASON / REMARKS (Audit Log)</label>
                      <textarea value={overrideRemarks} onChange={e => setOverrideRemarks(e.target.value)} required placeholder="e.g. 50% Concession on tuition fees approved by Principal" rows="3" style={{ width: '92%', padding: '6px 10px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13, fontFamily: 'inherit' }} />
                    </div>
                    <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 6 }}>
                      <button type="button" onClick={() => setShowOverrideForm(false)} style={{ padding: '6px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, background: C.white, fontSize: 12, cursor: 'pointer' }}>Cancel</button>
                      <button type="submit" disabled={submittingOverride} style={{ padding: '6px 12px', border: 'none', borderRadius: 6, background: C.blue, color: C.white, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                        {submittingOverride ? 'Saving...' : 'Apply Fine/Concession'}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            )}

            {/* History Logs */}
            <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 20 }}>
              <h3 style={{ margin: '0 0 16px 0', fontSize: 14, fontWeight: 700, color: C.ink }}>Audit History</h3>
              {profileData.history?.length === 0 ? (
                <div style={{ fontSize: 12, color: C.muted }}>No modification logs.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {profileData.history?.map((hist, idx) => (
                    <div key={idx} style={{ padding: 12, background: C.bg, borderRadius: 8, fontSize: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontWeight: 700, color: C.ink }}>{hist.action}</span>
                        <span style={{ color: C.muted, fontSize: 10 }}>{hist.effectiveDate}</span>
                      </div>
                      <div style={{ color: C.ink, marginBottom: 4 }}>{hist.reason}</div>
                      <div style={{ color: C.muted, fontSize: 10 }}>Logged by: {hist.creator?.name || 'Admin'}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function FinanceTab({ classes, academicYears, triggerSuccess, triggerError }) {
  const [selectedClassId, setSelectedClassId] = useState('')
  const [students, setStudents] = useState([])
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [ledgerData, setLedgerData] = useState(null)
  const [dashboardMetrics, setDashboardMetrics] = useState(null)
  
  const [loadingMetrics, setLoadingMetrics] = useState(false)
  const [loadingLedger, setLoadingLedger] = useState(false)
  const [submittingPayment, setSubmittingPayment] = useState(false)
  const [submittingConcession, setSubmittingConcession] = useState(false)

  // Modal states
  const [showCollectModal, setShowCollectModal] = useState(false)
  const [showConcessionModal, setShowConcessionModal] = useState(false)

  // Payment form states
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('CASH')
  const [paymentSource, setPaymentSource] = useState('WEB_ADMIN')
  const [referenceNumber, setReferenceNumber] = useState('')
  const [remarks, setRemarks] = useState('')
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0])
  const [previewData, setPreviewData] = useState(null)
  const [loadingPreview, setLoadingPreview] = useState(false)

  // Concession form states
  const [concessionType, setConcessionType] = useState('SCHOLARSHIP')
  const [concessionMode, setConcessionMode] = useState('amount')
  const [concessionValue, setConcessionValue] = useState('')
  const [concessionRemarks, setConcessionRemarks] = useState('')

  // Load dashboard metrics
  const loadDashboardMetrics = useCallback(async () => {
    setLoadingMetrics(true)
    try {
      const res = await feesApi.getFinanceDashboard()
      if (res.data.success) {
        setDashboardMetrics(res.data.data)
      }
    } catch (err) {
      triggerError('Failed to load finance dashboard metrics.')
    } finally {
      setLoadingMetrics(false)
    }
  }, [triggerError])

  useEffect(() => {
    loadDashboardMetrics()
  }, [loadDashboardMetrics])

  // Load students of selected class
  useEffect(() => {
    if (!selectedClassId) {
      setStudents([])
      setSelectedStudentId('')
      setLedgerData(null)
      return
    }
    async function fetchStudents() {
      try {
        const res = await studentsApi.list({ classId: selectedClassId })
        setStudents(res.data.data || [])
      } catch (err) {
        triggerError('Failed to fetch class students.')
      }
    }
    fetchStudents()
  }, [selectedClassId, triggerError])

  // Load student ledger details
  const loadLedger = useCallback(async (studentId) => {
    if (!studentId) return
    setLoadingLedger(true)
    try {
      const res = await feesApi.getLedger(studentId)
      if (res.data.success) {
        setLedgerData(res.data.data)
      }
    } catch (err) {
      triggerError('Failed to load student fee ledger.')
    } finally {
      setLoadingLedger(false)
    }
  }, [triggerError])

  useEffect(() => {
    if (selectedStudentId) {
      loadLedger(selectedStudentId)
    } else {
      setLedgerData(null)
    }
  }, [selectedStudentId, loadLedger])

  // Handle allocation preview as paymentAmount changes
  useEffect(() => {
    if (!showCollectModal || !selectedStudentId) return
    const amt = parseFloat(paymentAmount)
    if (isNaN(amt) || amt <= 0) {
      setPreviewData(null)
      return
    }

    const delayDebounce = setTimeout(async () => {
      setLoadingPreview(true)
      try {
        const res = await feesApi.previewPayment({ studentId: selectedStudentId, amount: amt })
        if (res.data.success) {
          setPreviewData(res.data.data)
        }
      } catch (err) {
        setPreviewData(null)
      } finally {
        setLoadingPreview(false)
      }
    }, 400)

    return () => clearTimeout(delayDebounce)
  }, [paymentAmount, selectedStudentId, showCollectModal])

  // Submit payment
  const handleCollectSubmit = async (e) => {
    e.preventDefault()
    if (!paymentAmount || parseFloat(paymentAmount) <= 0) {
      triggerError('Please enter a valid payment amount.')
      return
    }
    setSubmittingPayment(true)
    try {
      const res = await feesApi.collectPayment({
        studentId: selectedStudentId,
        amount: parseFloat(paymentAmount),
        paymentMethod,
        paymentSource,
        referenceNumber,
        remarks,
        paymentDate
      })
      if (res.data.success) {
        triggerSuccess('Payment successfully collected and allocated.')
        setShowCollectModal(false)
        setPaymentAmount('')
        setReferenceNumber('')
        setRemarks('')
        setPreviewData(null)
        // Refresh
        loadLedger(selectedStudentId)
        loadDashboardMetrics()
      }
    } catch (err) {
      triggerError(err.response?.data?.message || 'Failed to record payment.')
    } finally {
      setSubmittingPayment(false)
    }
  }

  // Submit concession
  const handleConcessionSubmit = async (e) => {
    e.preventDefault()
    const val = parseFloat(concessionValue)
    if (isNaN(val) || val <= 0) {
      triggerError('Please enter a valid discount value.')
      return
    }
    setSubmittingConcession(true)
    try {
      const payload = {
        studentId: selectedStudentId,
        concessionType,
        remarks: concessionRemarks
      }
      if (concessionMode === 'percentage') {
        payload.percentage = val
      } else {
        payload.amount = val
      }

      const res = await feesApi.createConcession(payload)
      if (res.data.success) {
        triggerSuccess('Concession granted successfully.')
        setShowConcessionModal(false)
        setConcessionValue('')
        setConcessionRemarks('')
        // Refresh
        loadLedger(selectedStudentId)
        loadDashboardMetrics()
      }
    } catch (err) {
      triggerError(err.response?.data?.message || 'Failed to grant concession.')
    } finally {
      setSubmittingConcession(false)
    }
  }

  const selectedStudentObj = students.find(s => s.id === parseInt(selectedStudentId))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* 1. Dashboard Metrics Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
        <div style={{ padding: 20, background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: 13, color: C.muted, fontWeight: 600 }}>TODAY'S COLLECTION</span>
            <TrendingUp size={20} color={C.green} />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: C.ink }}>
            ₹{dashboardMetrics?.todayCollection?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </div>
          <span style={{ fontSize: 11, color: C.muted }}>Offline counter & gateway totals</span>
        </div>

        <div style={{ padding: 20, background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: 13, color: C.muted, fontWeight: 600 }}>TOTAL OUTSTANDING</span>
            <AlertTriangle size={20} color={C.yellow} />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: C.ink }}>
            ₹{dashboardMetrics?.outstandingAmount?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </div>
          <span style={{ fontSize: 11, color: C.muted }}>Unpaid balance from all assignments</span>
        </div>

        <div style={{ padding: 20, background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: 13, color: C.muted, fontWeight: 600 }}>OVERDUE ACCOUNTS</span>
            <Clock size={20} color={C.red} />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: C.ink }}>
            {dashboardMetrics?.overdueCount || 0}
          </div>
          <span style={{ fontSize: 11, color: C.muted }}>Students with passed due-dates</span>
        </div>
      </div>

      {/* 2. Operations Grid (Sidebar selector + Student Pane) */}
      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 24, alignItems: 'start' }}>
        
        {/* Sidebar Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, background: C.white, padding: 16, borderRadius: 12, border: `1px solid ${C.lineFaint}` }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: C.ink, margin: 0 }}>Select Student</h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: C.muted }}>CLASS</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${C.lineFaint}`, background: C.bg, color: C.ink, fontSize: 13 }}
            >
              <option value="">-- Choose Class --</option>
              {classes?.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          {selectedClassId && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: C.muted }}>STUDENT</label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${C.lineFaint}`, background: C.bg, color: C.ink, fontSize: 13 }}
              >
                <option value="">-- Select Student --</option>
                {students?.map(s => (
                  <option key={s.id} value={s.id}>{s.name} (Roll: {s.rollNo || 'N/A'})</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Financial Detail Workspace */}
        <div style={{ minHeight: 400 }}>
          {!selectedStudentId ? (
            <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 40, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', height: '100%' }}>
              <DollarSign size={48} color={C.muted} style={{ marginBottom: 12 }} />
              <h4 style={{ fontSize: 16, fontWeight: 700, color: C.ink, margin: '0 0 4px 0' }}>No Student Selected</h4>
              <p style={{ fontSize: 13, color: C.muted, margin: 0, maxWidth: 320 }}>Select a class and choose a student from the sidebar to review fee ledgers, concessions, and collect payments.</p>
            </div>
          ) : loadingLedger ? (
            <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
              <RefreshCw size={24} className="spin" color={C.blue} />
              <span style={{ fontSize: 14, color: C.muted, fontWeight: 500 }}>Loading ledger ledger...</span>
            </div>
          ) : ledgerData ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              
              {/* Header Info Pane */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: C.white, padding: 16, borderRadius: 12, border: `1px solid ${C.lineFaint}` }}>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: C.ink }}>{selectedStudentObj?.name}</div>
                  <div style={{ fontSize: 12, color: C.muted }}>Roll No: {selectedStudentObj?.rollNo || 'N/A'} | Status: <span style={{ color: selectedStudentObj?.isActive ? C.green : C.red, fontWeight: 700 }}>{selectedStudentObj?.isActive ? 'Active' : 'Inactive'}</span></div>
                </div>
                <div style={{ display: 'flex', gap: 12 }}>
                  <button
                    onClick={() => setShowConcessionModal(true)}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: C.bg, border: `1px solid ${C.lineFaint}`, borderRadius: 8, fontSize: 13, fontWeight: 600, color: C.ink, cursor: 'pointer' }}
                  >
                    <Percent size={14} /> Concession
                  </button>
                  <button
                    onClick={() => setShowCollectModal(true)}
                    disabled={parseFloat(ledgerData.ledger?.totalOutstanding || 0) <= 0}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: parseFloat(ledgerData.ledger?.totalOutstanding || 0) <= 0 ? C.muted : C.blue, border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, color: C.white, cursor: parseFloat(ledgerData.ledger?.totalOutstanding || 0) <= 0 ? 'not-allowed' : 'pointer' }}
                  >
                    <Plus size={14} /> Collect Fee
                  </button>
                </div>
              </div>

              {/* Materialized Ledger Summary Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
                <div style={{ background: C.white, padding: 12, borderRadius: 8, border: `1px solid ${C.lineFaint}`, textAlign: 'center' }}>
                  <div style={{ fontSize: 10, color: C.muted, fontWeight: 700 }}>TOTAL CHARGES</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: C.ink, marginTop: 4 }}>₹{parseFloat(ledgerData.ledger?.totalCharges || 0).toFixed(2)}</div>
                </div>
                <div style={{ background: C.white, padding: 12, borderRadius: 8, border: `1px solid ${C.lineFaint}`, textAlign: 'center' }}>
                  <div style={{ fontSize: 10, color: C.muted, fontWeight: 700 }}>DISCOUNTS/CONCESSIONS</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: C.green, marginTop: 4 }}>-₹{parseFloat(ledgerData.ledger?.totalDiscount || 0).toFixed(2)}</div>
                </div>
                <div style={{ background: C.white, padding: 12, borderRadius: 8, border: `1px solid ${C.lineFaint}`, textAlign: 'center' }}>
                  <div style={{ fontSize: 10, color: C.muted, fontWeight: 700 }}>TOTAL PAID</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: C.blue, marginTop: 4 }}>₹{parseFloat(ledgerData.ledger?.totalPaid || 0).toFixed(2)}</div>
                </div>
                <div style={{ background: C.white, padding: 12, borderRadius: 8, border: `1px solid ${C.lineFaint}`, textAlign: 'center', borderLeft: `3px solid ${parseFloat(ledgerData.ledger?.totalOutstanding || 0) > 0 ? C.red : C.green}` }}>
                  <div style={{ fontSize: 10, color: C.muted, fontWeight: 700 }}>OUTSTANDING</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: parseFloat(ledgerData.ledger?.totalOutstanding || 0) > 0 ? C.red : C.green, marginTop: 4 }}>
                    ₹{parseFloat(ledgerData.ledger?.totalOutstanding || 0).toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Installment Schedules Timeline */}
              <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 16 }}>
                <h4 style={{ fontSize: 14, fontWeight: 700, color: C.ink, margin: '0 0 12px 0' }}>Installment Schedules</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {Object.entries((ledgerData.schedules || []).reduce((acc, s) => {
                    acc[s.installmentName] = acc[s.installmentName] || [];
                    acc[s.installmentName].push(s);
                    return acc;
                  }, {})).map(([termName, schedules]) => {
                    let termPlanned = 0;
                    let termDiscount = 0;
                    let termPaid = 0;
                    let termRemaining = 0;
                    let isTermOverdue = false;
                    let dueDateStr = schedules[0]?.dueDate;
                    
                    const termDetails = schedules.map(s => {
                      const idx = ledgerData.schedules.indexOf(s);
                      const totalCharges = ledgerData.schedules.reduce((sum, item) => sum + parseFloat(item.plannedAmount || 0), 0)
                      const totalDiscount = ledgerData.concessions?.reduce((sum, item) => sum + parseFloat(item.calculatedAmount || 0), 0) || 0
                      let discount = 0
                      if (totalCharges > 0) {
                        if (idx === ledgerData.schedules.length - 1) {
                          const discountAcc = ledgerData.schedules.slice(0, -1).reduce((acc, item) => acc + Math.round(((parseFloat(item.plannedAmount) / totalCharges) * totalDiscount) * 100) / 100, 0)
                          discount = totalDiscount - discountAcc
                        } else {
                          discount = Math.round(((parseFloat(s.plannedAmount) / totalCharges) * totalDiscount) * 100) / 100
                        }
                      }

                      const paid = ledgerData.allocations?.filter(a => a.installmentScheduleId === s.id).reduce((sum, a) => sum + parseFloat(a.allocatedAmount || 0), 0) || 0
                      const remaining = Math.max(0, parseFloat(s.plannedAmount) - discount - paid)

                      const isOverdue = new Date(s.dueDate) < new Date() && remaining > 0.01

                      termPlanned += parseFloat(s.plannedAmount);
                      termDiscount += discount;
                      termPaid += paid;
                      termRemaining += remaining;
                      if (isOverdue) isTermOverdue = true;

                      return { s, discount, paid, remaining, isOverdue };
                    });

                    return (
                      <div key={termName} style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 12, background: C.bg, borderRadius: 8, borderLeft: `4px solid ${termRemaining <= 0.01 ? C.green : (isTermOverdue ? C.red : C.yellow)}` }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: C.ink }}>{termName}</div>
                            <div style={{ fontSize: 11, color: C.muted }}>Due: {dueDateStr}</div>
                          </div>
                          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                            <div style={{ textAlign: 'right' }}>
                              <div style={{ fontSize: 12, color: C.muted }}>Planned: ₹{termPlanned.toFixed(2)}</div>
                              <div style={{ fontSize: 12, color: C.green }}>Discount: -₹{termDiscount.toFixed(2)}</div>
                              <div style={{ fontSize: 12, color: C.blue }}>Paid: ₹{termPaid.toFixed(2)}</div>
                            </div>
                            <div style={{ minWidth: 100, textAlign: 'right' }}>
                              <div style={{ fontSize: 14, fontWeight: 800, color: termRemaining <= 0.01 ? C.green : C.ink }}>
                                ₹{termRemaining.toFixed(2)}
                              </div>
                              <div style={{ fontSize: 10, fontWeight: 700, color: termRemaining <= 0.01 ? C.green : (isTermOverdue ? C.red : C.yellow) }}>
                                {termRemaining <= 0.01 ? 'PAID' : (isTermOverdue ? 'OVERDUE' : 'PENDING')}
                              </div>
                            </div>
                          </div>
                        </div>
                        
                        {/* Breakdown of Fee Heads for this Term */}
                        <div style={{ marginTop: 4, paddingTop: 8, borderTop: `1px dashed ${C.lineFaint}`, display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {termDetails.map(detail => (
                            <div key={detail.s.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                              <span style={{ color: C.muted }}>{detail.s.feeHeadName}</span>
                              <span style={{ fontWeight: 600, color: C.ink }}>₹{parseFloat(detail.s.plannedAmount || 0).toFixed(2)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Transactions History */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                
                {/* Concessions */}
                <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 16 }}>
                  <h4 style={{ fontSize: 14, fontWeight: 700, color: C.ink, margin: '0 0 12px 0' }}>Concessions Log</h4>
                  {!ledgerData.concessions?.length ? (
                    <div style={{ fontSize: 12, color: C.muted, padding: 12, textAlign: 'center' }}>No concessions registered.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {ledgerData.concessions.map(c => (
                        <div key={c.id} style={{ padding: 10, background: C.bg, borderRadius: 8, fontSize: 12 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: C.ink }}>
                            <span>{c.concessionType}</span>
                            <span style={{ color: C.green }}>₹{parseFloat(c.calculatedAmount).toFixed(2)}</span>
                          </div>
                          {c.percentage && <div style={{ color: C.muted, fontSize: 11 }}>Value: {c.percentage}% discount</div>}
                          {c.remarks && <div style={{ marginTop: 4, fontStyle: 'italic', color: C.muted }}>"{c.remarks}"</div>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Payments */}
                <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 16 }}>
                  <h4 style={{ fontSize: 14, fontWeight: 700, color: C.ink, margin: '0 0 12px 0' }}>Payments Log</h4>
                  {!ledgerData.payments?.length ? (
                    <div style={{ fontSize: 12, color: C.muted, padding: 12, textAlign: 'center' }}>No payments collected yet.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {ledgerData.payments.map(p => (
                        <div key={p.id} style={{ padding: 10, background: C.bg, borderRadius: 8, fontSize: 12 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: C.ink }}>
                            <span>Receipt ID: #{p.id}</span>
                            <span style={{ color: C.blue }}>₹{parseFloat(p.amount).toFixed(2)}</span>
                          </div>
                          <div style={{ color: C.muted, fontSize: 11, display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
                            <span>Method: {p.paymentMethod}</span>
                            <span>Date: {p.paymentDate}</span>
                          </div>
                          {p.referenceNumber && <div style={{ color: C.muted, fontSize: 11 }}>Ref: {p.referenceNumber}</div>}
                          {p.remarks && <div style={{ marginTop: 4, color: C.muted, fontSize: 11 }}>"{p.remarks}"</div>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>

            </div>
          ) : null}
        </div>

      </div>

      {/* Collect Payment Modal */}
      {showCollectModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(30,41,59,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ background: C.white, padding: 24, borderRadius: 12, border: `1px solid ${C.lineFaint}`, width: 500, boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, color: C.ink, margin: 0 }}>Collect Payment</h3>
              <button onClick={() => setShowCollectModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.muted }}><X size={18} /></button>
            </div>

            <form onSubmit={handleCollectSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              
              {/* Payment Preview Comparison block */}
              <div style={{ background: C.bg, padding: 12, borderRadius: 8, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: 12 }}>
                <div>
                  <div style={{ color: C.muted, fontWeight: 700 }}>BEFORE PAYMENT</div>
                  <div style={{ color: C.ink, marginTop: 4 }}>Outstanding: ₹{parseFloat(ledgerData?.ledger?.totalOutstanding || 0).toFixed(2)}</div>
                  <div style={{ color: C.ink }}>Paid: ₹{parseFloat(ledgerData?.ledger?.totalPaid || 0).toFixed(2)}</div>
                </div>
                <div>
                  <div style={{ color: C.muted, fontWeight: 700 }}>AFTER PAYMENT (PREVIEW)</div>
                  <div style={{ color: C.ink, marginTop: 4 }}>
                    Remaining: ₹{Math.max(0, parseFloat(ledgerData?.ledger?.totalOutstanding || 0) - (parseFloat(paymentAmount) || 0)).toFixed(2)}
                  </div>
                  <div style={{ color: C.blue, fontWeight: 700 }}>
                    New Paid: ₹{(parseFloat(ledgerData?.ledger?.totalPaid || 0) + (parseFloat(paymentAmount) || 0)).toFixed(2)}
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: 11, fontWeight: 600, color: C.muted }}>AMOUNT (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${C.lineFaint}`, color: C.ink, fontSize: 13 }}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: 11, fontWeight: 600, color: C.muted }}>PAYMENT DATE</label>
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${C.lineFaint}`, color: C.ink, fontSize: 13 }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: 11, fontWeight: 600, color: C.muted }}>METHOD</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${C.lineFaint}`, color: C.ink, fontSize: 13 }}
                  >
                    <option value="CASH">CASH</option>
                    <option value="UPI">UPI</option>
                    <option value="CHEQUE">CHEQUE</option>
                    <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                    <option value="NEFT">NEFT</option>
                    <option value="RTGS">RTGS</option>
                    <option value="DD">DD</option>
                    <option value="CARD">CARD</option>
                  </select>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ fontSize: 11, fontWeight: 600, color: C.muted }}>SOURCE</label>
                  <select
                    value={paymentSource}
                    onChange={(e) => setPaymentSource(e.target.value)}
                    style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${C.lineFaint}`, color: C.ink, fontSize: 13 }}
                  >
                    <option value="WEB_ADMIN">WEB_ADMIN</option>
                    <option value="ACCOUNTANT">ACCOUNTANT</option>
                    <option value="CASHIER">CASHIER</option>
                    <option value="SYSTEM">SYSTEM</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: C.muted }}>REFERENCE NUMBER (optional)</label>
                <input
                  type="text"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${C.lineFaint}`, color: C.ink, fontSize: 13 }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: C.muted }}>REMARKS</label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${C.lineFaint}`, color: C.ink, fontSize: 13, resize: 'none' }}
                />
              </div>

              {/* Allocation Split Preview */}
              {loadingPreview ? (
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 11, color: C.muted }}>
                  <RefreshCw size={12} className="spin" /> Generating allocation breakdown...
                </div>
              ) : previewData?.allocations?.length > 0 ? (
                <div style={{ background: C.bg, padding: 10, borderRadius: 8, border: `1px solid ${C.lineFaint}` }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, marginBottom: 6 }}>SIMULATED FIFO ALLOCATIONS</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {previewData.allocations.map((alloc, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: C.ink }}>
                        <span>{alloc.installmentName} ({alloc.feeHeadName})</span>
                        <span style={{ fontWeight: 700, color: C.blue }}>₹{alloc.allocatedAmount.toFixed(2)}</span>
                      </div>
                    ))}
                    {previewData.remainingAmount > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, color: C.yellow, borderTop: `1px dashed ${C.lineFaint}`, paddingTop: 4, marginTop: 4 }}>
                        <span>Overpayment Unallocated Balance:</span>
                        <span>₹{previewData.remainingAmount.toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                </div>
              ) : null}

              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 8 }}>
                <button
                  type="button"
                  onClick={() => setShowCollectModal(false)}
                  style={{ padding: '8px 16px', background: 'none', border: `1px solid ${C.lineFaint}`, borderRadius: 8, fontSize: 13, fontWeight: 600, color: C.ink, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPayment || !paymentAmount}
                  style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: C.blue, border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, color: C.white, cursor: submittingPayment ? 'not-allowed' : 'pointer' }}
                >
                  {submittingPayment && <RefreshCw size={14} className="spin" />} Confirm Collection
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Grant Concession Modal */}
      {showConcessionModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(30,41,59,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ background: C.white, padding: 24, borderRadius: 12, border: `1px solid ${C.lineFaint}`, width: 450, boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, color: C.ink, margin: 0 }}>Grant Fee Concession</h3>
              <button onClick={() => setShowConcessionModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.muted }}><X size={18} /></button>
            </div>

            <form onSubmit={handleConcessionSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: C.muted }}>CONCESSION TYPE</label>
                <select
                  value={concessionType}
                  onChange={(e) => setConcessionType(e.target.value)}
                  style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${C.lineFaint}`, color: C.ink, fontSize: 13 }}
                >
                  <option value="SCHOLARSHIP">SCHOLARSHIP</option>
                  <option value="SIBLING">SIBLING</option>
                  <option value="EMPLOYEE">EMPLOYEE</option>
                  <option value="MANAGEMENT">MANAGEMENT</option>
                  <option value="GOVERNMENT">GOVERNMENT</option>
                  <option value="SPECIAL">SPECIAL</option>
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: C.muted }}>DISCOUNT TYPE</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setConcessionMode('amount')}
                    style={{ flex: 1, padding: 8, borderRadius: 8, border: `1.5px solid ${concessionMode === 'amount' ? C.blue : C.lineFaint}`, background: concessionMode === 'amount' ? `${C.blue}11` : C.white, color: concessionMode === 'amount' ? C.blue : C.ink, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
                  >
                    Flat Amount (₹)
                  </button>
                  <button
                    type="button"
                    onClick={() => setConcessionMode('percentage')}
                    style={{ flex: 1, padding: 8, borderRadius: 8, border: `1.5px solid ${concessionMode === 'percentage' ? C.blue : C.lineFaint}`, background: concessionMode === 'percentage' ? `${C.blue}11` : C.white, color: concessionMode === 'percentage' ? C.blue : C.ink, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
                  >
                    Percentage (%)
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: C.muted }}>
                  {concessionMode === 'amount' ? 'FLAT DISCOUNT AMOUNT (₹)' : 'DISCOUNT PERCENTAGE (%)'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={concessionValue}
                  onChange={(e) => setConcessionValue(e.target.value)}
                  style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${C.lineFaint}`, color: C.ink, fontSize: 13 }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: C.muted }}>REMARKS / REASON</label>
                <textarea
                  rows={3}
                  required
                  value={concessionRemarks}
                  onChange={(e) => setConcessionRemarks(e.target.value)}
                  style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${C.lineFaint}`, color: C.ink, fontSize: 13, resize: 'none' }}
                />
              </div>

              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 8 }}>
                <button
                  type="button"
                  onClick={() => setShowConcessionModal(false)}
                  style={{ padding: '8px 16px', background: 'none', border: `1px solid ${C.lineFaint}`, borderRadius: 8, fontSize: 13, fontWeight: 600, color: C.ink, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingConcession || !concessionValue}
                  style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: C.blue, border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, color: C.white, cursor: submittingConcession ? 'not-allowed' : 'pointer' }}
                >
                  {submittingConcession && <RefreshCw size={14} className="spin" />} Apply Concession
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  )
}

/* ───────────────────────────────────────────────────────────────────────────
   TAB: RECEIPTS & BRANDING
   ─────────────────────────────────────────────────────────────────────────── */
function ReceiptsTab({ academicYears, classes, triggerSuccess, triggerError }) {
  const [view, setView] = useState('list') // list | template
  
  // List State
  const [receipts, setReceipts] = useState([])
  const [loading, setLoading] = useState(false)
  const [filters, setFilters] = useState({
    student: '',
    receiptNumber: '',
    academicYearId: '',
    status: ''
  })

  // Template State
  const [template, setTemplate] = useState({
    address: '', phone: '', email: '', gstNumber: '', footerText: '', logoUrl: ''
  })
  const [savingTemplate, setSavingTemplate] = useState(false)

  // Voiding State
  const [showVoid, setShowVoid] = useState(false)
  const [voidId, setVoidId] = useState(null)
  const [voidReason, setVoidReason] = useState('')
  const [voiding, setVoiding] = useState(false)

  const activeYear = academicYears.find(y => y.status === 'ACTIVE')

  useEffect(() => {
    if (activeYear && !filters.academicYearId) {
      setFilters(prev => ({ ...prev, academicYearId: activeYear.id }))
    }
  }, [activeYear])

  const loadReceipts = async () => {
    setLoading(true)
    try {
      const res = await feesApi.getReceipts(filters)
      if (res.data.success) {
        setReceipts(res.data.data)
      }
    } catch (err) {
      triggerError('Failed to load receipts.')
    } finally {
      setLoading(false)
    }
  }

  const loadTemplate = async () => {
    try {
      const res = await feesApi.getReceiptTemplate()
      if (res.data.success) {
        setTemplate(res.data.data)
      }
    } catch (err) {
      triggerError('Failed to load template settings.')
    }
  }

  useEffect(() => {
    if (view === 'list') {
      if (filters.academicYearId) loadReceipts()
    } else {
      loadTemplate()
    }
  }, [view, filters.academicYearId])

  const handleSaveTemplate = async (e) => {
    e.preventDefault()
    setSavingTemplate(true)
    try {
      const res = await feesApi.updateReceiptTemplate(template)
      if (res.data.success) {
        triggerSuccess('Receipt template updated successfully!')
      }
    } catch (err) {
      triggerError('Failed to update receipt template.')
    } finally {
      setSavingTemplate(false)
    }
  }

  const handleDownload = async (id, seqNum) => {
    try {
      triggerSuccess('Generating PDF...')
      const res = await feesApi.downloadReceiptPdf(id)
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `receipt_${seqNum}.pdf`)
      document.body.appendChild(link)
      link.click()
      link.parentNode.removeChild(link)
    } catch (err) {
      triggerError('Failed to download receipt.')
    }
  }

  const handleVoid = async (e) => {
    e.preventDefault()
    if (!voidReason) return triggerError('Reason is required.')
    setVoiding(true)
    try {
      const res = await feesApi.voidReceipt(voidId, { reason: voidReason })
      if (res.data.success) {
        triggerSuccess('Receipt voided.')
        setShowVoid(false)
        setVoidId(null)
        setVoidReason('')
        loadReceipts()
      }
    } catch (err) {
      triggerError(err.response?.data?.message || 'Failed to void receipt.')
    } finally {
      setVoiding(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Sub Navigation */}
      <div style={{ display: 'flex', gap: 16 }}>
        <button
          onClick={() => setView('list')}
          style={{
            padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer',
            background: view === 'list' ? C.blue : C.white,
            color: view === 'list' ? C.white : C.ink,
            boxShadow: view === 'list' ? '0 4px 12px rgba(37,99,235,0.2)' : '0 1px 3px rgba(0,0,0,0.1)'
          }}
        >
          Receipt History & Log
        </button>
        <button
          onClick={() => setView('template')}
          style={{
            padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer',
            background: view === 'template' ? C.blue : C.white,
            color: view === 'template' ? C.white : C.ink,
            boxShadow: view === 'template' ? '0 4px 12px rgba(37,99,235,0.2)' : '0 1px 3px rgba(0,0,0,0.1)'
          }}
        >
          <Settings size={14} style={{ display: 'inline', marginBottom: -2, marginRight: 6 }} />
          Branding & Settings
        </button>
      </div>

      {view === 'template' && (
        <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}`, padding: 24, maxWidth: 800 }}>
          <h3 style={{ margin: '0 0 20px 0', fontSize: 16, fontWeight: 700, color: C.ink }}>Receipt Branding & Template</h3>
          <form onSubmit={handleSaveTemplate} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>SCHOOL ADDRESS (PRINTED ON RECEIPT)</label>
                <textarea rows={3} value={template.address || ''} onChange={e => setTemplate({...template, address: e.target.value})} style={{ width: '100%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13, resize: 'none' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>FOOTER TEXT / DISCLAIMER</label>
                <textarea rows={3} value={template.footerText || ''} onChange={e => setTemplate({...template, footerText: e.target.value})} style={{ width: '100%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13, resize: 'none' }} />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>PHONE NUMBER</label>
                <input value={template.phone || ''} onChange={e => setTemplate({...template, phone: e.target.value})} style={{ width: '90%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>EMAIL ADDRESS</label>
                <input type="email" value={template.email || ''} onChange={e => setTemplate({...template, email: e.target.value})} style={{ width: '90%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>GST NUMBER (IF APPLICABLE)</label>
                <input value={template.gstNumber || ''} onChange={e => setTemplate({...template, gstNumber: e.target.value})} style={{ width: '90%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
              </div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, marginBottom: 6 }}>LOGO URL (HTTPS://...)</label>
              <input value={template.logoUrl || ''} onChange={e => setTemplate({...template, logoUrl: e.target.value})} style={{ width: '96.5%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }} />
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button type="submit" disabled={savingTemplate} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 20px', borderRadius: 8, border: 'none', background: C.blue, color: C.white, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                {savingTemplate ? <RefreshCw size={16} className="spin" /> : <Save size={16} />} Save Branding Settings
              </button>
            </div>
          </form>
        </div>
      )}

      {view === 'list' && (
        <div style={{ background: C.white, borderRadius: 12, border: `1px solid ${C.lineFaint}` }}>
          {/* Filters Bar */}
          <div style={{ padding: '16px 20px', borderBottom: `1px solid ${C.lineFaint}`, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 200, position: 'relative' }}>
              <Search size={14} color={C.muted} style={{ position: 'absolute', top: 10, left: 12 }} />
              <input
                placeholder="Search student name or admission no..."
                value={filters.student}
                onChange={e => setFilters({...filters, student: e.target.value})}
                onKeyDown={e => e.key === 'Enter' && loadReceipts()}
                style={{ width: '100%', padding: '8px 12px 8px 32px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13, boxSizing: 'border-box' }}
              />
            </div>
            <div style={{ width: 160 }}>
              <input
                placeholder="Receipt No..."
                value={filters.receiptNumber}
                onChange={e => setFilters({...filters, receiptNumber: e.target.value})}
                onKeyDown={e => e.key === 'Enter' && loadReceipts()}
                style={{ width: '100%', padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13, boxSizing: 'border-box' }}
              />
            </div>
            <select
              value={filters.academicYearId}
              onChange={e => { setFilters({...filters, academicYearId: e.target.value}); }}
              style={{ width: 140, padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }}
            >
              <option value="">All Years</option>
              {academicYears.map(ay => <option key={ay.id} value={ay.id}>{ay.name}</option>)}
            </select>
            <select
              value={filters.status}
              onChange={e => { setFilters({...filters, status: e.target.value}); }}
              style={{ width: 140, padding: '8px 12px', border: `1.5px solid ${C.lineFaint}`, borderRadius: 6, fontSize: 13 }}
            >
              <option value="">All Statuses</option>
              <option value="GENERATED">GENERATED</option>
              <option value="PENDING">PENDING</option>
              <option value="VOID">VOID</option>
              <option value="REPLACED">REPLACED</option>
            </select>
            <button onClick={loadReceipts} style={{ padding: '8px 16px', background: C.ink, color: C.white, border: 'none', borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              Filter
            </button>
          </div>

          {/* Table */}
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: C.bg, borderBottom: `1px solid ${C.lineFaint}`, fontSize: 11, color: C.muted, textTransform: 'uppercase' }}>
                  <th style={{ padding: '12px 20px' }}>Receipt No</th>
                  <th style={{ padding: '12px 20px' }}>Date</th>
                  <th style={{ padding: '12px 20px' }}>Student Details</th>
                  <th style={{ padding: '12px 20px' }}>Amount</th>
                  <th style={{ padding: '12px 20px' }}>Status</th>
                  <th style={{ padding: '12px 20px', width: 160 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="6" style={{ padding: 32, textAlign: 'center', color: C.muted }}><RefreshCw size={18} className="spin" /></td></tr>
                ) : receipts.length === 0 ? (
                  <tr><td colSpan="6" style={{ padding: 40, textAlign: 'center', color: C.muted }}>No receipts found.</td></tr>
                ) : (
                  receipts.map(rec => {
                    const statusColor = rec.status === 'GENERATED' ? C.green : rec.status === 'VOID' ? C.red : rec.status === 'REPLACED' ? C.yellow : C.blue
                    const std = rec.payment?.financialAccount?.Student
                    const cls = std?.Class
                    const receiptNumStr = `${rec.prefix}/${rec.academicYearCode}/${String(rec.sequenceNumber).padStart(6, '0')}`

                    return (
                      <tr key={rec.id} style={{ borderBottom: `1px solid ${C.lineFaint}`, fontSize: 13, background: rec.status === 'VOID' ? '#FAFAFA' : C.white }}>
                        <td style={{ padding: '12px 20px', fontWeight: 700, color: C.ink }}>
                          {receiptNumStr}
                          {rec.originalReceiptId && (
                            <div style={{ fontSize: 10, color: C.yellow, fontWeight: 600, marginTop: 4 }}>REPLACEMENT</div>
                          )}
                        </td>
                        <td style={{ padding: '12px 20px', color: C.muted }}>{rec.receiptDate}</td>
                        <td style={{ padding: '12px 20px' }}>
                          <div style={{ fontWeight: 600, color: C.ink }}>{std?.name || 'Unknown'}</div>
                          <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{std?.admissionNo} • {cls ? `${cls.name} ${cls.section}` : ''}</div>
                        </td>
                        <td style={{ padding: '12px 20px', fontWeight: 700, color: C.ink }}>
                          ₹{rec.payment?.amount || '0.00'}
                          <div style={{ fontSize: 11, color: C.muted, marginTop: 2, fontWeight: 500 }}>{rec.payment?.paymentMethod}</div>
                        </td>
                        <td style={{ padding: '12px 20px' }}>
                          <span style={{ padding: '4px 8px', borderRadius: 4, background: `${statusColor}15`, color: statusColor, fontSize: 10, fontWeight: 700 }}>
                            {rec.status}
                          </span>
                        </td>
                        <td style={{ padding: '12px 20px' }}>
                          <div style={{ display: 'flex', gap: 12 }}>
                            <button 
                              onClick={() => handleDownload(rec.id, receiptNumStr.replace(/\//g, '_'))}
                              disabled={rec.status === 'VOID'}
                              style={{ background: 'none', border: 'none', color: rec.status === 'VOID' ? C.muted : C.blue, cursor: rec.status === 'VOID' ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontWeight: 600, fontSize: 12 }}
                            >
                              PDF
                            </button>
                            {rec.status === 'GENERATED' && (
                              <button
                                onClick={() => { setVoidId(rec.id); setShowVoid(true) }}
                                style={{ background: 'none', border: 'none', color: C.red, cursor: 'pointer', fontSize: 12, fontWeight: 600 }}
                              >
                                Void
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Void Modal */}
      {showVoid && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: C.white, borderRadius: 16, width: 400, boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)', overflow: 'hidden', animation: 'scaleIn 0.2s ease-out' }}>
            <div style={{ padding: '20px 24px', borderBottom: `1px solid ${C.lineFaint}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: C.red, display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={18} /> Void Receipt
              </h3>
              <button onClick={() => setShowVoid(false)} style={{ background: 'none', border: 'none', color: C.muted, cursor: 'pointer' }}><X size={20} /></button>
            </div>
            <form onSubmit={handleVoid} style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <p style={{ margin: 0, fontSize: 13, color: C.muted, lineHeight: 1.5 }}>
                Voiding a receipt will permanently mark it as void in the audit log. The underlying payment will remain intact, but the receipt cannot be regenerated.
              </p>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: C.muted }}>REASON FOR VOIDING</label>
                <textarea
                  rows={3}
                  required
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  placeholder="e.g. Generated by mistake, details incorrect..."
                  style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${C.lineFaint}`, color: C.ink, fontSize: 13, resize: 'none' }}
                />
              </div>

              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 8 }}>
                <button
                  type="button"
                  onClick={() => setShowVoid(false)}
                  style={{ padding: '8px 16px', background: 'none', border: `1px solid ${C.lineFaint}`, borderRadius: 8, fontSize: 13, fontWeight: 600, color: C.ink, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={voiding || !voidReason}
                  style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: C.red, border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, color: C.white, cursor: voiding ? 'not-allowed' : 'pointer' }}
                >
                  {voiding && <RefreshCw size={14} className="spin" />} Confirm Void
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

