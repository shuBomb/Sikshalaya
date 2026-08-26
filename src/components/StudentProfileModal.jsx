import React, { useState, useEffect } from 'react'
import { students as studentsApi, behaviour as behaviourApi, attendance as attendanceApi } from '../api'
import ReportCardView from '../pages/ReportCardView'

const C = {
  blue: '#2563EB', green: '#10B981', yellow: '#F59E0B',
  red: '#EF4444', bg: '#F8FAFC', ink: '#1E293B',
  muted: '#94A3B8', lineFaint: '#E2E8F0',
}

export default function StudentProfileModal({ student, onClose }) {
  const [activeTab, setActiveTab] = useState('overview')
  const [metrics, setMetrics] = useState(null)
  const [behaviourLogs, setBehaviourLogs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!student) return
    setLoading(true)
    Promise.all([
      studentsApi.metrics(student.id).catch(() => null),
      behaviourApi.logs({ studentId: student.id }).catch(() => null)
    ]).then(([metricsRes, behaviourRes]) => {
      if (metricsRes?.data?.data) {
        setMetrics(metricsRes.data.data)
      }
      if (behaviourRes?.data?.data) {
        setBehaviourLogs(behaviourRes.data.data)
      }
      setLoading(false)
    })
  }, [student])

  if (!student) return null

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'academics', label: 'Academics' },
    { id: 'behaviour', label: 'Behaviour' },
  ]

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
      <div style={{ background: '#fff', borderRadius: 12, width: 1000, maxWidth: '100%', maxHeight: '95vh', overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
        
        {/* Header */}
        <div style={{ padding: '24px 32px', borderBottom: `1px solid ${C.lineFaint}`, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', background: '#F8FAFC' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: C.ink }}>{student.name}</h2>
            <div style={{ display: 'flex', gap: 16, marginTop: 8, fontSize: 13, color: C.muted }}>
              <span>Admission No: <strong style={{color: C.ink}}>{student.admissionNo}</strong></span>
              <span>Roll No: <strong style={{color: C.ink}}>{student.rollNo || '—'}</strong></span>
              <span>Guardian: <strong style={{color: C.ink}}>{student.guardianName || '—'} ({student.guardianPhone})</strong></span>
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', fontSize: 24, cursor: 'pointer', color: C.muted }}>&times;</button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', borderBottom: `1px solid ${C.lineFaint}`, padding: '0 32px' }}>
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: '16px 24px',
                background: 'transparent',
                border: 'none',
                borderBottom: activeTab === tab.id ? `3px solid ${C.blue}` : '3px solid transparent',
                color: activeTab === tab.id ? C.blue : C.muted,
                fontWeight: activeTab === tab.id ? 700 : 500,
                fontSize: 14,
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflow: 'auto', padding: 32, background: '#fff' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 40, color: C.muted }}>Loading student data...</div>
          ) : (
            <>
              {/* Overview Tab */}
              {activeTab === 'overview' && (
                <div>
                  <h3 style={{ marginTop: 0, marginBottom: 20, color: C.ink }}>Performance Metrics</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
                    <MetricCard title="Academics" value={metrics?.academicsPct} unit="%" color={C.blue} />
                    <MetricCard title="Punctuality" value={metrics?.punctualityPct} unit="%" color={C.yellow} />
                    <MetricCard title="Behaviour Score" value={metrics?.behaviourScore} unit="" color={C.green} isRaw={true} />
                  </div>
                  
                  <div style={{ marginTop: 40 }}>
                    <h3 style={{ marginBottom: 16, color: C.ink }}>Personal Details</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, fontSize: 14 }}>
                      <DetailRow label="Gender" value={student.gender} />
                      <DetailRow label="DOB" value={student.dateOfBirth?.substring(0, 10)} />
                      <DetailRow label="Guardian Email" value={student.guardianEmail} />
                      <DetailRow label="City / State" value={`${student.city || ''} ${student.state ? ', ' + student.state : ''}`} />
                    </div>
                  </div>
                </div>
              )}

              {/* Academics Tab */}
              {activeTab === 'academics' && (
                <div style={{ margin: -32, marginTop: -20 }}>
                  {/* Reuse the ReportCard component, wrapped to fit */}
                  <div style={{ transform: 'scale(0.9)', transformOrigin: 'top center' }}>
                    <ReportCardView studentId={student.id} />
                  </div>
                </div>
              )}

              {/* Behaviour Tab */}
              {activeTab === 'behaviour' && (
                <div>
                  <h3 style={{ marginTop: 0, marginBottom: 20, color: C.ink }}>Behaviour Logs</h3>
                  {behaviourLogs.length === 0 ? (
                    <div style={{ padding: 40, textAlign: 'center', color: C.muted, background: C.bg, borderRadius: 8 }}>
                      No behaviour logs found for this student.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {behaviourLogs.map((log, i) => (
                        <div key={i} style={{ padding: 16, border: `1px solid ${C.lineFaint}`, borderRadius: 8, display: 'flex', gap: 16 }}>
                          <div style={{ 
                            width: 40, height: 40, borderRadius: 20, 
                            background: log.remark?.toLowerCase().includes('good') ? `${C.green}20` : `${C.red}20`,
                            color: log.remark?.toLowerCase().includes('good') ? C.green : C.red,
                            display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold'
                          }}>
                            {log.score}
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 600, color: C.ink }}>{log.category} - {log.remark}</div>
                            <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>
                              Logged by {log.logger?.name || 'Admin'} on {new Date(log.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function MetricCard({ title, value, unit, color, isRaw }) {
  const displayVal = value !== undefined && value !== null 
    ? (isRaw ? value : Math.floor(value)) 
    : '—'
    
  return (
    <div style={{ background: C.bg, padding: 24, borderRadius: 12, border: `1px solid ${C.lineFaint}` }}>
      <div style={{ color: C.muted, fontSize: 13, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>{title}</div>
      <div style={{ marginTop: 12, display: 'flex', alignItems: 'baseline', gap: 4 }}>
        <span style={{ fontSize: 36, fontWeight: 800, color }}>{displayVal}</span>
        <span style={{ fontSize: 16, fontWeight: 600, color: C.muted }}>{displayVal !== '—' ? unit : ''}</span>
      </div>
    </div>
  )
}

function DetailRow({ label, value }) {
  return (
    <div style={{ display: 'flex', padding: '12px 0', borderBottom: `1px dashed ${C.lineFaint}` }}>
      <span style={{ width: 140, color: C.muted, fontWeight: 500 }}>{label}</span>
      <span style={{ color: C.ink, fontWeight: 600 }}>{value || '—'}</span>
    </div>
  )
}
