/* ==========================================================================
   SpotOn : Booking, Home & My Tickets Logic
   ========================================================================== */
document.addEventListener("DOMContentLoaded", () => {
  const TIER_MULTIPLIERS = { Standard: 1.0, Student: 0.8, VIP: 1.5 };
  const PROMO_CODES = { YEYPROMO: 0.1, RESERVINI: 0.15 };

function getEvents() {
  const initialEvents =
    typeof EVENTS_DATA !== "undefined" ? EVENTS_DATA : [];

  const saved = localStorage.getItem("spoton_events");

  if (!saved) {
    localStorage.setItem("spoton_events", JSON.stringify(initialEvents));
    return initialEvents;
  }

  const savedEvents = JSON.parse(saved);

  // Add new events from data.js while keeping saved updates for existing events.
  const events = initialEvents.map((event) => {
    const savedEvent = savedEvents.find((item) => item.id === event.id);
    return savedEvent ? { ...event, ...savedEvent } : event;
  });

  // Keep any saved events that are not in data.js.
  savedEvents.forEach((savedEvent) => {
    if (!events.some((event) => event.id === savedEvent.id)) {
      events.push(savedEvent);
    }
  });

  localStorage.setItem("spoton_events", JSON.stringify(events));
  return events;
}

  function getTickets() {
    return JSON.parse(localStorage.getItem("spoton_tickets") || "[]");
  }

  // Mobile navbar toggle
  const menuToggle = document.getElementById("menuToggle");
  const mainNav = document.getElementById("mainNav");
  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => mainNav.classList.toggle("open"));
  }

  /* ------------------------------------------------------------------------
     1. index.html : Carousel, Countdown & Upcoming Events
     ------------------------------------------------------------------------ */
  const carouselTrack = document.getElementById("carouselTrack");
  const upcomingGrid = document.getElementById("upcomingEventsGrid");

  if (carouselTrack || upcomingGrid) {
    const upcoming = getEvents().filter((ev) => ev.status !== "Past" && ev.status !== "Canceled");

    // Hero carousel
    if (carouselTrack) {
      const featured = upcoming.slice(0, 3);
      let slideIndex = 0;

      carouselTrack.innerHTML = featured
        .map(
          (ev) => `
          <article class="carousel-slide">
            <div class="carousel-content">
              <span class="slide-category">${ev.category}</span>
              <h2>${ev.title}</h2>
              <p>${ev.description || ""}</p>
              <div class="slide-meta">
                <span>${ev.date}</span>
                <span>${ev.venue}, ${ev.city}</span>
                <span>From ${ev.price.toFixed(2)} TND</span>
              </div>
              <a href="booking.html?id=${ev.id}" class="btn">Book Now</a>
            </div>
            <div class="carousel-image">
              <img src="${ev.image}" alt="${ev.title}">
            </div>
          </article>`
        )
        .join("");

      const showSlide = (idx) => {
        if (!featured.length) return;
        slideIndex = (idx + featured.length) % featured.length;
        carouselTrack.style.transform = `translateX(-${slideIndex * 100}%)`;
      };

      document.getElementById("carouselPrev")?.addEventListener("click", () => showSlide(slideIndex - 1));
      document.getElementById("carouselNext")?.addEventListener("click", () => showSlide(slideIndex + 1));
    }

    // Countdown : nearest event
    const nextEvent = [...upcoming].sort((a, b) => new Date(a.date) - new Date(b.date))[0];
    const cdTitle = document.getElementById("countdownEventTitle");

    if (nextEvent && cdTitle) {
      cdTitle.textContent = nextEvent.title;
      document.getElementById("countdownEventMeta").textContent = `${nextEvent.date} • ${nextEvent.venue}, ${nextEvent.city}`;
      document.getElementById("countdownBookBtn").href = `booking.html?id=${nextEvent.id}`;

      const target = new Date(nextEvent.date).getTime();
      const tick = () => {
        const diff = Math.max(0, target - Date.now());
        document.getElementById("cdDays").textContent = String(Math.floor(diff / 86400000)).padStart(2, "0");
        document.getElementById("cdHours").textContent = String(Math.floor((diff / 3600000) % 24)).padStart(2, "0");
        document.getElementById("cdMinutes").textContent = String(Math.floor((diff / 60000) % 60)).padStart(2, "0");
        document.getElementById("cdSeconds").textContent = String(Math.floor((diff / 1000) % 60)).padStart(2, "0");
      };
      tick();
      setInterval(tick, 1000);
    }

    // Upcoming events grid 
    if (upcomingGrid) {
      upcomingGrid.innerHTML = upcoming
        .slice(0, 4)
        .map((ev) => {
          const soldOut = ev.seatsRemaining <= 0 || ev.status === "Sold Out";
          return `
            <article class="event-card">
              <img src="${ev.image}" alt="${ev.title}">
              <div class="event-card-body">
                <span class="event-badge">${ev.category}</span>
                <h3>${ev.title}</h3>
                <p class="event-card-meta">${ev.date} &bull; ${ev.city}</p>
                <p class="event-card-meta">${soldOut ? "Sold Out" : `${ev.seatsRemaining} seats left`}</p>
                <div class="event-card-footer">
                  <span class="event-price">${ev.price.toFixed(2)} TND</span>
                  ${soldOut ? `<span class="btn-outline">Sold Out</span>` : `<a href="booking.html?id=${ev.id}" class="btn">Book</a>`}
                </div>
              </div>
            </article>`;
        })
        .join("");
    }
  }

  /* ------------------------------------------------------------------------
     2. booking.html : Form Calculation, Seat Check & Save Reservation
     ------------------------------------------------------------------------ */
  const bookingForm = document.getElementById("bookingForm");

  if (bookingForm) {
    const eventSelect = document.getElementById("eventSelect");
    const categorySelect = document.getElementById("ticketCategory");
    const qtyInput = document.getElementById("ticketQuantity");
    const promoInput = document.getElementById("promoCode");
    const promoMessage = document.getElementById("promoMessage");
    const bookingError = document.getElementById("bookingError");
    const submitBtn = document.getElementById("submitBookingBtn");
    let discountRate = 0;

    // Populate event dropdown
    getEvents().forEach((ev) => {
      if (ev.status === "Past" || ev.status === "Canceled") return;
      const opt = document.createElement("option");
      opt.value = ev.id;
      opt.textContent = `${ev.title} — ${ev.price.toFixed(2)} TND (${ev.seatsRemaining} left)`;
      if (ev.seatsRemaining <= 0) opt.disabled = true;
      eventSelect.appendChild(opt);
    });

    // Pre-select event from ?id=
    const urlId = new URLSearchParams(window.location.search).get("id");
    if (urlId) eventSelect.value = urlId;

    function updateSummary() {
      const ev = getEvents().find((item) => item.id === Number(eventSelect.value));
      const category = categorySelect.value;
      const qty = Math.max(1, Math.min(5, Number(qtyInput.value) || 1));

      document.getElementById("summaryTierLabel").textContent = category;
      document.getElementById("summaryQty").textContent = qty;

      if (!ev) return;

      document.getElementById("summaryEventTitle").textContent = ev.title;
      document.getElementById("summaryEventMeta").textContent = `${ev.date} • ${ev.venue}, ${ev.city}`;
      document.getElementById("summarySeatsCount").textContent = `${ev.seatsRemaining} / ${ev.totalSeats || 100}`;
      document.getElementById("seatsMeter").max = ev.totalSeats || 100;
      document.getElementById("seatsMeter").value = ev.seatsRemaining;

      const unitPrice = ev.price * (TIER_MULTIPLIERS[category] || 1);
      const subtotal = unitPrice * qty;
      const discount = subtotal * discountRate;
      const total = subtotal - discount;

      document.getElementById("summaryUnitPrice").textContent = `${unitPrice.toFixed(2)} TND`;
      document.getElementById("summarySubtotal").textContent = `${subtotal.toFixed(2)} TND`;
      document.getElementById("summaryDiscount").textContent = `- ${discount.toFixed(2)} TND`;
      document.getElementById("summaryTotal").textContent = `${total.toFixed(2)} TND`;

      if (qty > ev.seatsRemaining) {
        bookingError.hidden = false;
        bookingError.textContent = `Only ${ev.seatsRemaining} seat(s) remaining.`;
        submitBtn.disabled = true;
      } else {
        bookingError.hidden = true;
        submitBtn.disabled = false;
      }
    }

    document.getElementById("applyPromoBtn").addEventListener("click", () => {
      const code = promoInput.value.trim().toUpperCase();
      if (PROMO_CODES[code]) {
        discountRate = PROMO_CODES[code];
        promoMessage.textContent = `Promo ${code} applied (-${discountRate * 100}%).`;
      } else {
        discountRate = 0;
        promoMessage.textContent = code ? "Invalid promo code." : "";
      }
      updateSummary();
    });

    eventSelect.addEventListener("change", updateSummary);
    categorySelect.addEventListener("change", updateSummary);
    qtyInput.addEventListener("input", updateSummary);

    bookingForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!bookingForm.checkValidity()) {
        bookingForm.reportValidity();
        return;
      }

      const events = getEvents();
      const idx = events.findIndex((ev) => ev.id === Number(eventSelect.value));
      const qty = Number(qtyInput.value);

      if (idx === -1 || qty < 1 || qty > 5 || qty > events[idx].seatsRemaining) {
        bookingError.hidden = false;
        bookingError.textContent = "Not enough seats available.";
        return;
      }

      const ev = events[idx];
      const category = categorySelect.value;
      const totalPaid = ev.price * (TIER_MULTIPLIERS[category] || 1) * qty * (1 - discountRate);
      const reference = `SPO-2026-${Math.floor(1000 + Math.random() * 9000)}`;

      // Deduct seats
      events[idx].seatsRemaining -= qty;
      if (events[idx].seatsRemaining === 0) events[idx].status = "Sold Out";
      localStorage.setItem("spoton_events", JSON.stringify(events));

      // Save ticket
      const tickets = getTickets();
      tickets.unshift({
        reference,
        eventId: ev.id,
        eventTitle: ev.title,
        eventDate: ev.date,
        eventVenue: `${ev.venue}, ${ev.city}`,
        category,
        quantity: qty,
        fullName: document.getElementById("participantName").value.trim(),
        email: document.getElementById("participantEmail").value.trim(),
        phone: document.getElementById("participantPhone").value.trim(),
        totalPaid: Number(totalPaid.toFixed(2))
      });
      localStorage.setItem("spoton_tickets", JSON.stringify(tickets));

      alert(`Reservation confirmed! Reference: ${reference}`);
      window.location.href = "tickets.html";
    });

    updateSummary();
  }

  /* ------------------------------------------------------------------------
     3. tickets.html : List, Search, Print & Cancel Reservation
     ------------------------------------------------------------------------ */
  const ticketsList = document.getElementById("ticketsList");

  if (ticketsList) {
    const searchInput = document.getElementById("ticketSearchInput");
    const emptyState = document.getElementById("emptyTicketsState");

    function renderTickets(query = "") {
      const all = getTickets();
      const filtered = query
        ? all.filter((t) => t.reference.toLowerCase().includes(query.trim().toLowerCase()))
        : all;

      document.getElementById("ticketsCount").textContent = filtered.length;

      if (filtered.length === 0) {
        ticketsList.innerHTML = "";
        emptyState.hidden = false;
        return;
      }

      emptyState.hidden = true;
      ticketsList.innerHTML = filtered
        .map(
          (t) => `
          <article class="ticket-card">
            <div class="ticket-header">
              <span class="ticket-ref">${t.reference}</span>
              <span class="ticket-tier-badge">${t.category} &times; ${t.quantity}</span>
            </div>
            <div class="ticket-body">
              <div class="ticket-info">
                <h3>${t.eventTitle}</h3>
                <p><strong>Holder:</strong> ${t.fullName}</p>
                <p><strong>Date:</strong> ${t.eventDate}</p>
                <p><strong>Venue:</strong> ${t.eventVenue}</p>
                <p><strong>Total:</strong> ${t.totalPaid.toFixed(2)} TND</p>
              </div>
            </div>
            <div class="ticket-footer">
              <button type="button" class="btn-outline print-btn">Print Pass</button>
              <button type="button" class="btn btn-danger cancel-btn" data-ref="${t.reference}">Cancel</button>
            </div>
          </article>`
        )
        .join("");
    }

    searchInput.addEventListener("input", () => renderTickets(searchInput.value));
    document.getElementById("clearSearchBtn").addEventListener("click", () => {
      searchInput.value = "";
      renderTickets();
    });

    ticketsList.addEventListener("click", (e) => {
      if (e.target.matches(".print-btn")) {
        window.print();
      }

      if (e.target.matches(".cancel-btn")) {
        const ref = e.target.dataset.ref;
        if (!confirm(`Cancel reservation ${ref}?`)) return;

        const tickets = getTickets();
        const tIdx = tickets.findIndex((t) => t.reference === ref);
        if (tIdx !== -1) {
          const canceled = tickets[tIdx];
          const events = getEvents();
          const eIdx = events.findIndex((ev) => ev.id === canceled.eventId);
          if (eIdx !== -1) {
            events[eIdx].seatsRemaining += canceled.quantity;
            if (events[eIdx].status === "Sold Out") events[eIdx].status = "Upcoming";
            localStorage.setItem("spoton_events", JSON.stringify(events));
          }
          tickets.splice(tIdx, 1);
          localStorage.setItem("spoton_tickets", JSON.stringify(tickets));
          renderTickets(searchInput.value);
        }
      }
    });

    renderTickets();
  }
});