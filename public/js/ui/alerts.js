export function showAlert(message, type = 'success', autoHide = true) {
  const container = document.getElementById('alertContainer');
  if (!container) {
    alert(message);
    return null;
  }

  const el = document.createElement('div');
  el.className = `alert alert-${type} alert-dismissible fade show`;
  el.innerHTML = `
    <div>${message}</div>
    <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Fermer"></button>
  `;
  container.appendChild(el);

  // autoHide timer
  if (autoHide) {
    setTimeout(() => {
      el.remove();
    }, 4000);
  }

  return el; 
}
