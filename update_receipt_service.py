import re

with open('server/services/receiptService.js', 'r') as f:
    content = f.read()

# Replace the payment block inside receiptSnapshot
old_payment_block = """    payment: {
      amount: parseFloat(payment.amount),
      paymentMethod: payment.paymentMethod,
      referenceNumber: payment.referenceNumber,
      receiptDate: payment.paymentDate,
      collectorName: collector ? (collector.name || collector.email) : 'Administrator'
    },"""

new_payment_block = """    payment: {
      amount: parseFloat(payment.amount),
      paymentMethod: payment.paymentMethod,
      referenceNumber: payment.referenceNumber,
      receiptDate: payment.paymentDate,
      collectorName: collector ? (collector.name || collector.email) : 'Administrator',
      principalCollected: payment.allocations.reduce((sum, a) => sum + parseFloat(a.principalComponent || a.allocatedAmount), 0),
      lateFeeCollected: payment.allocations.reduce((sum, a) => sum + parseFloat(a.lateFeeComponent || 0), 0),
      totalCollected: parseFloat(payment.amount)
    },"""

if old_payment_block in content:
    content = content.replace(old_payment_block, new_payment_block)
    with open('server/services/receiptService.js', 'w') as f:
        f.write(content)
    print("Updated receiptService.js")
else:
    print("Could not find the payment block to replace.")

