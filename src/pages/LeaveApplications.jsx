import React, { useState, useEffect } from 'react'
import { leaveApplications } from '../api'

export default function LeaveApplications() {
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  
  // For the dialog
  const [selectedApp, setSelectedApp] = useState(null)
  const [adminComments, setAdminComments] = useState('')
  const [actionType, setActionType] = useState('') // 'Approved' or 'Rejected'
  const [processing, setProcessing] = useState(false)

  useEffect(() => {
    fetchApplications()
  }, [])

  const fetchApplications = async () => {
    try {
      setLoading(true)
      const res = await leaveApplications.getAll()
      if (res.data.success) {
        setApplications(res.data.data)
      } else {
        setError(res.data.message)
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load applications')
    } finally {
      setLoading(false)
    }
  }

  const handleAction = async () => {
    if (!selectedApp) return
    setProcessing(true)
    try {
      const res = await leaveApplications.updateStatus(selectedApp.id, actionType, adminComments)
      if (res.data.success) {
        setApplications(apps => apps.map(app => 
          app.id === selectedApp.id 
            ? { ...app, status: actionType, adminComments } 
            : app
        ))
        closeDialog()
      } else {
        alert(res.data.message || 'Action failed')
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Action failed')
    } finally {
      setProcessing(false)
    }
  }

  const openDialog = (app, type) => {
    setSelectedApp(app)
    setActionType(type)
    setAdminComments(app.adminComments || '')
  }

  const closeDialog = () => {
    setSelectedApp(null)
    setActionType('')
    setAdminComments('')
  }

  const getStatusBadge = (status) => {
    const styles = {
      Pending: { bg: '#FEF3C7', color: '#D97706' },
      Approved: { bg: '#DCFCE7', color: '#16A34A' },
      Rejected: { bg: '#FEE2E2', color: '#DC2626' }
    }
    const style = styles[status] || { bg: '#F1F5F9', color: '#64748B' }
    return (
      <span style={{ 
        padding: '4px 12px', borderRadius: 20, fontSize: 12, 
        fontWeight: 600, backgroundColor: style.bg, color: style.color 
      }}>
        {status}
      </span>
    )
  }

  if (loading) return <div style={{ padding: 24 }}>Loading applications...</div>
  if (error) return <div style={{ padding: 24, color: 'red' }}>Error: {error}</div>

  return (
    <div style={{ padding: 32, maxWidth: 1200, margin: '0 auto', fontFamily: 'Inter, sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, color: '#1E293B', margin: 0 }}>Leave Applications</h1>
          <p style={{ color: '#64748B', margin: '4px 0 0 0' }}>Manage teacher leave requests</p>
        </div>
      </div>

      <div style={{ background: 'white', borderRadius: 12, border: '1px solid #E2E8F0', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
              <th style={{ padding: '16px 24px', fontSize: 13, color: '#64748B', fontWeight: 600 }}>Teacher</th>
              <th style={{ padding: '16px 24px', fontSize: 13, color: '#64748B', fontWeight: 600 }}>Leave Type</th>
              <th style={{ padding: '16px 24px', fontSize: 13, color: '#64748B', fontWeight: 600 }}>Duration</th>
              <th style={{ padding: '16px 24px', fontSize: 13, color: '#64748B', fontWeight: 600 }}>Reason</th>
              <th style={{ padding: '16px 24px', fontSize: 13, color: '#64748B', fontWeight: 600 }}>Status</th>
              <th style={{ padding: '16px 24px', fontSize: 13, color: '#64748B', fontWeight: 600 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {applications.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: '40px 24px', textAlign: 'center', color: '#64748B' }}>
                  No leave applications found.
                </td>
              </tr>
            ) : applications.map(app => (
              <tr key={app.id} style={{ borderBottom: '1px solid #E2E8F0' }}>
                <td style={{ padding: '16px 24px', fontSize: 14, color: '#1E293B', fontWeight: 500 }}>
                  {app.teacher?.name}
                  <div style={{ fontSize: 12, color: '#64748B', fontWeight: 400 }}>{app.teacher?.employeeId}</div>
                </td>
                <td style={{ padding: '16px 24px', fontSize: 14, color: '#475569' }}>{app.leaveType}</td>
                <td style={{ padding: '16px 24px', fontSize: 14, color: '#475569' }}>
                  {new Date(app.startDate).toLocaleDateString()} <br/>to<br/> {new Date(app.endDate).toLocaleDateString()}
                </td>
                <td style={{ padding: '16px 24px', fontSize: 14, color: '#475569', maxWidth: 200, wordWrap: 'break-word' }}>
                  {app.reason}
                </td>
                <td style={{ padding: '16px 24px' }}>{getStatusBadge(app.status)}</td>
                <td style={{ padding: '16px 24px' }}>
                  {app.status === 'Pending' ? (
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button 
                        onClick={() => openDialog(app, 'Approved')}
                        style={{ padding: '6px 12px', background: '#22C55E', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 13, fontWeight: 500 }}
                      >
                        Approve
                      </button>
                      <button 
                        onClick={() => openDialog(app, 'Rejected')}
                        style={{ padding: '6px 12px', background: '#EF4444', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 13, fontWeight: 500 }}
                      >
                        Reject
                      </button>
                    </div>
                  ) : (
                    <div style={{ fontSize: 13, color: '#64748B' }}>
                      Processed
                      {app.adminComments && (
                        <div style={{ marginTop: 4, fontStyle: 'italic', fontSize: 12 }}>"{app.adminComments}"</div>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Action Dialog */}
      {selectedApp && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 50, padding: 20
        }}>
          <div style={{ background: 'white', borderRadius: 12, width: '100%', maxWidth: 400, padding: 24 }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: 18, color: '#1E293B' }}>
              Confirm {actionType}
            </h3>
            <p style={{ margin: '0 0 16px 0', fontSize: 14, color: '#475569' }}>
              You are about to mark this leave request as <strong>{actionType}</strong>.
            </p>
            
            <div style={{ marginBottom: 24 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#475569', marginBottom: 8 }}>
                Add Comments (Optional)
              </label>
              <textarea 
                value={adminComments}
                onChange={e => setAdminComments(e.target.value)}
                style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #E2E8F0', minHeight: 80, boxSizing: 'border-box' }}
                placeholder="E.g., Approved, enjoy your leave."
              />
            </div>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <button 
                onClick={closeDialog}
                disabled={processing}
                style={{ padding: '8px 16px', background: 'transparent', color: '#64748B', border: '1px solid #E2E8F0', borderRadius: 6, cursor: 'pointer', fontWeight: 500 }}
              >
                Cancel
              </button>
              <button 
                onClick={handleAction}
                disabled={processing}
                style={{ 
                  padding: '8px 16px', 
                  background: actionType === 'Approved' ? '#22C55E' : '#EF4444', 
                  color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 500 
                }}
              >
                {processing ? 'Saving...' : `Confirm ${actionType}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
