/* LAYMO Cafe - main script (all pages) */


/* Saved order (cart) */
var CART_KEY = "laymoCart"; // saved as { item name: quantity }

function loadCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY)) || {}; }
  catch (error) { return {}; } // empty order if nothing is saved
}
function saveCart(cart) {
  try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }
  catch (error) { /* storage not available */ }
}
function clearCart() {
  try { localStorage.removeItem(CART_KEY); } catch (error) { /* storage not available */ }
  updateHeaderBadge();
}
// quantity between 0 and 20
function cleanQty(value) {
  return Math.min(20, Math.max(0, Math.floor(Number(value)) || 0));
}
// number of items next to Order in the menu
function updateHeaderBadge() {
  var badge = document.getElementById("cart-count");
  if (!badge) { return; }
  var cart = loadCart();
  var count = 0;
  for (var name in cart) { count += cleanQty(cart[name]); }
  badge.textContent = count;
  badge.title = count + " item(s) in your order";
  badge.hidden = count === 0;
}
updateHeaderBadge();

/* Mobile navigation */
var navToggle = document.getElementById("nav-toggle");
var mainNav = document.getElementById("main-nav");

if (navToggle && mainNav) {
  navToggle.addEventListener("click", function () {
    var isOpen = mainNav.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", String(isOpen)); // for screen readers
  });
}

/* Menu category filter */
/* each chip (chip-hot) controls one panel (panel-hot) */
var categories = ["hot", "cold", "sweets", "others"];

function showCategory(name) {
  for (var i = 0; i < categories.length; i++) {
    var chip = document.getElementById("chip-" + categories[i]);
    var panel = document.getElementById("panel-" + categories[i]);
    var active = categories[i] === name;
    chip.setAttribute("aria-selected", String(active)); // selected chip
    panel.hidden = !active;                              // show only this panel
  }
  // change the heading above the list
  document.getElementById("category-title").textContent =
    document.getElementById("chip-" + name).textContent;
}

// only on the menu page
if (document.getElementById("chip-hot")) {
  categories.forEach(function (name) {
    document.getElementById("chip-" + name).addEventListener("click", function () {
      showCategory(name);
    });
  });
}

/* send a form to Formspree, then call done(true or false) */
function sendToFormspree(form, extraData, done) {
  var data = new FormData(form);
  for (var key in extraData) { data.append(key, extraData[key]); }
  fetch(form.action, { method: "POST", body: data, headers: { Accept: "application/json" } })
    .then(function (response) { done(response.ok); })
    .catch(function () { done(false); });
}

/* Contact form */
var contactForm = document.getElementById("contact-form");
var formStatus = document.getElementById("form-status");

if (contactForm && formStatus) {
  contactForm.addEventListener("submit", function (event) {
    event.preventDefault();

    // the browser has already checked the HTML5 rules
    var name = document.getElementById("name").value.trim();
    var sendButton = contactForm.querySelector("button[type=submit]");

    // no Formspree link in the form yet, so only show a message
    if (contactForm.action.indexOf("formspree.io") === -1) {
      formStatus.hidden = false;
      formStatus.textContent = "Thank you, " + name + "! Your message has been received. We will reply soon.";
      contactForm.reset();
      return;
    }

    sendButton.disabled = true;
    sendToFormspree(contactForm, { _subject: "New message from the LAYMO website" }, function (ok) {
      sendButton.disabled = false;
      formStatus.hidden = false;
      if (ok) {
        formStatus.textContent = "Thank you, " + name + "! Your message has been sent. We will reply soon.";
        contactForm.reset();
      } else {
        formStatus.textContent = "Sorry, your message could not be sent. Please try again.";
      }
    });
  });
}

/* Order page */
var orderItems = document.getElementById("order-items");
var orderForm = document.getElementById("order-form");

/* update the summary and total */
function updateSummary() {
  var rows = orderItems.querySelectorAll(".order-row");
  var cartList = document.getElementById("cart-list");
  var total = 0;
  var html = "";

  rows.forEach(function (row) {
    var qty = Number(row.querySelector(".qty").textContent);
    if (qty > 0) {
      var lineTotal = qty * Number(row.dataset.price);
      total += lineTotal;
      html += "<li><span>" + qty + " x " + row.dataset.name + "</span><span>" +
              lineTotal.toFixed(1) + " OMR</span></li>";
    }
  });

  cartList.innerHTML = html || '<li class="cart-empty">Your order is empty. Add items from the list.</li>';
  document.getElementById("cart-total").textContent = total.toFixed(1) + " OMR";
  return total;
}

if (orderItems && orderForm) {
  // quantities saved from the menu page
  var savedCart = loadCart();
  orderItems.querySelectorAll(".order-row").forEach(function (row) {
    row.querySelector(".qty").textContent = cleanQty(savedCart[row.dataset.name]);
  });
  updateSummary();

  // keep the quantities between pages
  function saveOrderToCart() {
    var cart = {};
    orderItems.querySelectorAll(".order-row").forEach(function (row) {
      var qty = Number(row.querySelector(".qty").textContent);
      if (qty > 0) { cart[row.dataset.name] = qty; }
    });
    saveCart(cart);
    updateHeaderBadge();
  }

  // one listener for all + and - buttons
  orderItems.addEventListener("click", function (event) {
    var button = event.target.closest(".step-btn");
    if (!button) { return; }
    var qtyBox = button.closest(".order-row").querySelector(".qty");
    var qty = Number(qtyBox.textContent);
    qty = button.dataset.action === "plus" ? Math.min(qty + 1, 20) : Math.max(qty - 1, 0);
    qtyBox.textContent = qty;
    document.getElementById("order-error").hidden = true;
    updateSummary();
    saveOrderToCart();
  });

  orderForm.addEventListener("submit", function (event) {
    event.preventDefault(); // no server yet, so the order is only shown on this page
    var errorBox = document.getElementById("order-error");

    // the form uses novalidate, so check the rules here
    if (!orderForm.reportValidity()) { return; }

    var total = updateSummary();
    if (total === 0) {
      errorBox.textContent = "Please add at least one item to your order.";
      errorBox.hidden = false;
      return;
    }

    var orderNumber = "LAY-" + String(Math.floor(1000 + Math.random() * 9000));

    // list of items for the email
    var lines = [];
    orderItems.querySelectorAll(".order-row").forEach(function (row) {
      var qty = Number(row.querySelector(".qty").textContent);
      if (qty > 0) { lines.push(qty + " x " + row.dataset.name); }
    });

    // fill the confirmation and show it
    function showConfirmation() {
      document.getElementById("confirm-number").textContent = orderNumber;
      document.getElementById("confirm-details").textContent =
        "Thank you, " + document.getElementById("order-name").value.trim() + ". Pickup: " +
        document.getElementById("order-pickup").value.toLowerCase() + ".";
      document.getElementById("confirm-list").innerHTML = document.getElementById("cart-list").innerHTML;
      document.getElementById("confirm-total").textContent = total.toFixed(1) + " OMR";

      clearCart(); // order finished, empty the saved order

      document.getElementById("order-box").hidden = true;
      document.getElementById("order-confirmation").hidden = false;
      document.getElementById("confirm-title").focus();
    }

    // no Formspree link in the form yet, so only show the confirmation
    if (orderForm.action.indexOf("formspree.io") === -1) {
      showConfirmation();
      return;
    }

    var sendButton = orderForm.querySelector("button[type=submit]");
    sendButton.disabled = true;
    sendButton.textContent = "Sending...";

    sendToFormspree(orderForm, {
      _subject: "New LAYMO order " + orderNumber,
      order_number: orderNumber,
      items: lines.join(", "),
      total: total.toFixed(1) + " OMR"
    }, function (ok) {
      sendButton.disabled = false;
      sendButton.textContent = "Place order";
      if (ok) {
        showConfirmation();
      } else {
        errorBox.textContent = "Sorry, your order could not be sent. Please try again.";
        errorBox.hidden = false;
      }
    });
  });

  // new order
  document.getElementById("new-order").addEventListener("click", function () {
    orderItems.querySelectorAll(".qty").forEach(function (box) { box.textContent = "0"; });
    orderForm.reset();
    updateSummary();
    clearCart();
    document.getElementById("order-confirmation").hidden = true;
    document.getElementById("order-box").hidden = false;
  });
}

/* Menu page: Add to order buttons */
var menuSections = document.getElementById("menu-sections");

/* update the cards, the order bar and the badge */
function refreshMenu() {
  var cart = loadCart();
  var count = 0;
  var total = 0;

  menuSections.querySelectorAll(".menu-card").forEach(function (card) {
    var qty = cleanQty(cart[card.dataset.name]);
    card.querySelector(".qty").textContent = qty;
    card.querySelector(".add-btn").hidden = qty > 0;   // Add button only when 0
    card.querySelector(".stepper").hidden = qty === 0; // - / + once added
    count += qty;
    total += qty * Number(card.dataset.price);
  });

  document.getElementById("cart-bar").hidden = count === 0;
  document.getElementById("bar-count").textContent = count + (count === 1 ? " item" : " items");
  document.getElementById("bar-total").textContent = total.toFixed(1) + " OMR";
  updateHeaderBadge();
}

if (menuSections) {
  refreshMenu(); // show items added earlier

  menuSections.addEventListener("click", function (event) {
    var button = event.target.closest("[data-action]");
    if (!button) { return; }
    var name = button.closest(".menu-card").dataset.name;
    var cart = loadCart();
    var qty = cleanQty(cart[name]);
    qty = button.dataset.action === "plus" ? qty + 1 : qty - 1;
    qty = cleanQty(qty);
    if (qty > 0) { cart[name] = qty; } else { delete cart[name]; }
    saveCart(cart);
    refreshMenu();
  });
}
