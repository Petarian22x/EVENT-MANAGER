//booking.js

document.addEventListener("DOMContentLoaded", function () {
    const form = document.querySelector("[data-booking-form]");
    if (!form) return;

    const fullPrice = parseFloat(form.dataset.fullPrice) || 0;
    const concessionPrice = parseFloat(form.dataset.concessionPrice) || 0;
    const fullInput = document.getElementById("full_tickets");
    const concessionInput = document.getElementById("concession_tickets");
    const totalElement = document.getElementById("booking-total");

    //work out the running total from the two quantity boxes
    function updateTotal() {
        const fullQuantity = parseInt(fullInput.value) || 0;
        const concessionQuantity = parseInt(concessionInput.value) || 0;
        const total = fullQuantity * fullPrice + concessionQuantity * concessionPrice;
        totalElement.textContent = "£" + total.toFixed(2);
    }

    fullInput.addEventListener("input", updateTotal);
    concessionInput.addEventListener("input", updateTotal);
    updateTotal();
});
