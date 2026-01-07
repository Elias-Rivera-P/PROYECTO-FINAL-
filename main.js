document.addEventListener('DOMContentLoaded', function() {
    const primaryButtons = document.querySelectorAll('.btn-primary');
    primaryButtons.forEach(btn => {
        btn.classList.add('animate-pulse');
    });

    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('btn-primary')) {
            e.target.classList.remove('animate-pulse');
        }
    });
});