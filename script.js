document.addEventListener("DOMContentLoaded", () => {
  checkAuth();
  initUserInterface();
  initNavigation();
  initResetButtons();
  initDashboardPage();
  initApplicationDetailsPage();
  initClientsPage();
  initApplicationsPage();
});

const ITEMS_PER_PAGE = 10;
let currentApplicationDetailsId = null;

/* ---------------------------------
   АВТОРИЗАЦИЯ
--------------------------------- */
function isLoginPage() {
  return window.location.pathname.includes("login.html");
}

function getCurrentUser() {
  const userRaw = localStorage.getItem("mirbank_user");
  if (!userRaw) return null;

  try {
    return JSON.parse(userRaw);
  } catch (error) {
    console.error("Ошибка чтения пользователя:", error);
    return null;
  }
}

function checkAuth() {
  const user = getCurrentUser();

  if (!user && !isLoginPage()) {
    window.location.href = "login.html";
    return;
  }

  if (user && isLoginPage()) {
    window.location.href = "index.html";
  }
}

function logout() {
  localStorage.removeItem("mirbank_user");
  window.location.href = "login.html";
}

function initUserInterface() {
  const user = getCurrentUser();
  if (!user) return;

  const displayName = user.login || "Администратор";
  const displayRole = user.role || "admin";
  const avatarLetter = displayName.charAt(0).toUpperCase();

  document.querySelectorAll("#sidebar-user-name").forEach((el) => {
    el.textContent = displayName;
  });

  document.querySelectorAll("#sidebar-user-role").forEach((el) => {
    el.textContent = displayRole;
  });

  document.querySelectorAll("#sidebar-user-avatar").forEach((el) => {
    el.textContent = avatarLetter;
  });

  document.querySelectorAll("#topbar-user-avatar").forEach((el) => {
    el.textContent = avatarLetter;
  });
}

/* ---------------------------------
   НАВИГАЦИЯ
--------------------------------- */
function initNavigation() {
  const bodyPage = (document.body.dataset.page || "").trim().toLowerCase();
  const rawPath = window.location.pathname || "";
  const fileName = (rawPath.split("/").pop() || "index.html")
    .split("?")[0]
    .split("#")[0]
    .toLowerCase();

  const pageMap = {
    "index.html": "dashboard",
    "clients.html": "clients",
    "applications.html": "applications",
    "application-details.html": "applications",
    "application-details": "applications",
  };

  const currentPage =
    pageMap[bodyPage] || bodyPage || pageMap[fileName] || "dashboard";

  document.querySelectorAll(".sidebar-link[data-nav]").forEach((item) => {
    const isActive = item.dataset.nav === currentPage;
    item.classList.toggle("active", isActive);

    if (isActive) {
      item.setAttribute("aria-current", "page");
    } else {
      item.removeAttribute("aria-current");
    }
  });

  const sidebar = document.getElementById("sidebar");
  const toggle = document.getElementById("menuToggle");

  if (sidebar && toggle) {
    const closeSidebar = () => sidebar.classList.remove("open");

    toggle.addEventListener("click", () => {
      sidebar.classList.toggle("open");
    });

    document.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      if (
        window.innerWidth <= 900 &&
        sidebar.classList.contains("open") &&
        !sidebar.contains(target) &&
        !toggle.contains(target)
      ) {
        closeSidebar();
      }
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 900) {
        closeSidebar();
      }
    });
  }
}

/* ---------------------------------
   СБРОС ФИЛЬТРОВ
--------------------------------- */
function initResetButtons() {
  document.querySelectorAll("[data-reset-filters]").forEach((button) => {
    button.addEventListener("click", () => {
      const form = button.closest("form");
      if (form) {
        form.reset();
        form.dispatchEvent(new Event("filters-reset"));
      }
    });
  });
}

/* ---------------------------------
   ПАНЕЛЬ УПРАВЛЕНИЯ
--------------------------------- */
async function initDashboardPage() {
  const latestApplicationsBody = document.getElementById(
    "dashboard-latest-applications",
  );
  if (!latestApplicationsBody) return;

  try {
    const [clientsResponse, applicationsResponse] = await Promise.all([
      fetch("/api/clients"),
      fetch("/api/applications"),
    ]);

    if (!clientsResponse.ok || !applicationsResponse.ok) {
      throw new Error("Не удалось загрузить данные панели управления");
    }

    const clients = await clientsResponse.json();
    const applications = await applicationsResponse.json();

    renderDashboardMetrics(clients, applications);
    renderDashboardLatestApplications(applications);
    renderDashboardNotifications(applications);
  } catch (error) {
    console.error("Ошибка загрузки панели управления:", error);
    latestApplicationsBody.innerHTML = `
      <tr>
        <td colspan="6">Не удалось загрузить данные панели управления.</td>
      </tr>
    `;
  }
}

function renderDashboardMetrics(clients, applications) {
  const totalApplications = applications.length;
  const activeClients = clients.filter(
    (client) => client.status === "active",
  ).length;
  const approvedIncome = applications
    .filter((app) => app.status === "approved")
    .reduce((sum, app) => sum + Number(app.amount || 0), 0);
  const rejectedCount = applications.filter(
    (app) => app.status === "rejected",
  ).length;

  setText("dashboard-applications-count", totalApplications);
  setText("dashboard-active-clients-count", activeClients);
  setText("dashboard-income", formatCurrency(approvedIncome));
  setText("dashboard-errors-count", rejectedCount);
}

function renderDashboardLatestApplications(applications) {
  const tableBody = document.getElementById("dashboard-latest-applications");
  if (!tableBody) return;

  tableBody.innerHTML = "";

  const latestApplications = [...applications]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 5);

  if (!latestApplications.length) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6">Заявок пока нет.</td>
      </tr>
    `;
    return;
  }

  latestApplications.forEach((app) => {
    const { statusText, statusClass } = getApplicationStatusMeta(app.status);

    const row = `
      <tr>
        <td>${app.id}</td>
        <td>${escapeHtml(app.client_name || "—")}</td>
        <td>${escapeHtml(app.service_type || "—")}</td>
        <td><span class="badge ${statusClass}">${statusText}</span></td>
        <td>${formatDate(app.created_at)}</td>
        <td>
          <div class="table-actions">
            <a class="icon-button" href="application-details.html?id=${app.id}" title="Просмотр">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/>
                <circle cx="12" cy="12" r="2"/>
              </svg>
            </a>
          </div>
        </td>
      </tr>
    `;

    tableBody.insertAdjacentHTML("beforeend", row);
  });
}

function renderDashboardNotifications(applications) {
  const list = document.getElementById("dashboard-notifications");
  if (!list) return;

  list.innerHTML = "";

  const latestNotifications = [...applications]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 3);

  if (!latestNotifications.length) {
    list.innerHTML = `
      <li class="notification-item">
        <span class="notification-icon info">i</span>
        <span class="notification-title">Пока нет новых уведомлений.</span>
      </li>
    `;
    return;
  }

  latestNotifications.forEach((app) => {
    const notificationText = `Новая заявка #${app.id}: ${app.client_name || "Клиент"} / ${app.service_type || "Услуга"}`;
    list.insertAdjacentHTML(
      "beforeend",
      `
        <li class="notification-item">
          <span class="notification-icon info">i</span>
          <span class="notification-title">${escapeHtml(notificationText)}</span>
        </li>
      `,
    );
  });
}

/* ---------------------------------
   ДЕТАЛИ ЗАЯВКИ
--------------------------------- */
async function initApplicationDetailsPage() {
  const titleEl = document.getElementById("details-title");
  if (!titleEl) return;

  const params = new URLSearchParams(window.location.search);
  const applicationId = params.get("id");

  if (!applicationId) {
    showApplicationDetailsError("Не передан ID заявки.");
    return;
  }

  currentApplicationDetailsId = applicationId;

  try {
    const response = await fetch(`/api/applications/${applicationId}`);

    if (!response.ok) {
      throw new Error("Заявка не найдена");
    }

    const application = await response.json();
    renderApplicationDetails(application);
    bindApplicationDetailsActions();
  } catch (error) {
    console.error("Ошибка загрузки деталей заявки:", error);
    showApplicationDetailsError("Не удалось загрузить заявку.");
  }
}

function bindApplicationDetailsActions() {
  const approveButtons = [
    document.getElementById("approve-application-btn"),
    document.getElementById("approve-application-btn-side"),
  ];

  const rejectButtons = [
    document.getElementById("reject-application-btn"),
    document.getElementById("reject-application-btn-side"),
  ];

  approveButtons.forEach((button) => {
    if (!button) return;
    button.onclick = () =>
      updateApplicationStatus(currentApplicationDetailsId, "approved");
  });

  rejectButtons.forEach((button) => {
    if (!button) return;
    button.onclick = () =>
      updateApplicationStatus(currentApplicationDetailsId, "rejected");
  });
}

async function updateApplicationStatus(id, status) {
  if (!id) return;

  try {
    const response = await fetch(`/api/applications/${id}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ status }),
    });

    if (!response.ok) {
      throw new Error("Не удалось изменить статус");
    }

    const updated = await response.json();

    renderApplicationDetails(updated);
    alert(`Статус заявки #${updated.id} обновлён.`);
  } catch (error) {
    console.error("Ошибка смены статуса:", error);
    alert("Не удалось изменить статус заявки.");
  }
}

function renderApplicationDetails(application) {
  const { statusText, statusClass } = getApplicationStatusMeta(
    application.status,
  );

  setText("details-breadcrumb", `#${application.id}`);
  setText("details-title", `Заявка #${application.id}`);
  setText(
    "details-subtitle",
    `${application.service_type || "Услуга"} / ${application.client_name || "Клиент"}`,
  );

  setText("details-id", application.id);
  setText("details-service-type", application.service_type || "—");
  setText("details-amount", formatCurrency(application.amount));
  setText("details-date", formatDate(application.created_at));
  setText("details-status-text", statusText);
  setText("details-client-name", application.client_name || "—");
  setText("details-client-type", mapClientTypeToRu(application.client_type));
  setText("details-client-email", application.email || "—");
  setText("details-client-id", application.client_id || "—");

  const statusBadge = document.getElementById("details-status-badge");
  if (statusBadge) {
    statusBadge.className = `badge ${statusClass}`;
    statusBadge.textContent = statusText;
  }

  const activityList = document.getElementById("details-activity-list");
  if (activityList) {
    activityList.innerHTML = `
      <li class="activity-item">${formatDate(application.created_at)} — Заявка создана</li>
      <li class="activity-item">Клиент: ${escapeHtml(application.client_name || "—")}</li>
      <li class="activity-item">Услуга: ${escapeHtml(application.service_type || "—")}</li>
      <li class="activity-item">Статус: ${statusText}</li>
    `;
  }
}

function showApplicationDetailsError(message) {
  setText("details-breadcrumb", "Ошибка");
  setText("details-title", "Ошибка загрузки");
  setText("details-subtitle", message);
  setText("details-id", "—");
  setText("details-service-type", "—");
  setText("details-amount", "—");
  setText("details-date", "—");
  setText("details-status-text", "—");
  setText("details-client-name", "—");
  setText("details-client-type", "—");
  setText("details-client-email", "—");
  setText("details-client-id", "—");

  const statusBadge = document.getElementById("details-status-badge");
  if (statusBadge) {
    statusBadge.className = "badge badge-error";
    statusBadge.textContent = "Ошибка";
  }

  const activityList = document.getElementById("details-activity-list");
  if (activityList) {
    activityList.innerHTML = `<li class="activity-item">${escapeHtml(message)}</li>`;
  }
}

/* ---------------------------------
   КЛИЕНТЫ
--------------------------------- */
let allClients = [];
let filteredClients = [];
let currentClientsPage = 1;

async function initClientsPage() {
  const tableBody = document.getElementById("clients-table");
  if (!tableBody) return;

  const searchInput = document.getElementById("client-search");
  const statusSelect = document.getElementById("client-status");
  const typeSelect = document.getElementById("client-type");
  const form = searchInput?.closest("form");

  renderPaginationControls({
    pageType: "clients",
    onPageChange: (page) => {
      currentClientsPage = page;
      renderClientsPage();
    },
  });

  await loadClientsData();

  const applyFilters = () => {
    const searchValue = (searchInput?.value || "").trim().toLowerCase();
    const statusValue = statusSelect?.value || "Все";
    const typeValue = typeSelect?.value || "Все";

    filteredClients = allClients.filter((client) => {
      const matchesSearch =
        !searchValue ||
        String(client.id).toLowerCase().includes(searchValue) ||
        String(client.name || "")
          .toLowerCase()
          .includes(searchValue) ||
        String(client.email || "")
          .toLowerCase()
          .includes(searchValue);

      const clientStatus = mapClientStatusToRu(client.status);
      const clientType = mapClientTypeToRu(client.type);

      const matchesStatus =
        statusValue === "Все" || clientStatus === statusValue;
      const matchesType = typeValue === "Все" || clientType === typeValue;

      return matchesSearch && matchesStatus && matchesType;
    });

    currentClientsPage = 1;
    renderClientsPage();
  };

  searchInput?.addEventListener("input", applyFilters);
  statusSelect?.addEventListener("change", applyFilters);
  typeSelect?.addEventListener("change", applyFilters);
  form?.addEventListener("filters-reset", applyFilters);
}

async function loadClientsData() {
  const tableBody = document.getElementById("clients-table");
  if (!tableBody) return;

  try {
    const response = await fetch("/api/clients");
    if (!response.ok) throw new Error("Не удалось получить клиентов");

    allClients = await response.json();
    filteredClients = [...allClients];
    currentClientsPage = 1;

    renderClientsPage();
  } catch (error) {
    console.error("Ошибка загрузки клиентов:", error);
    tableBody.innerHTML = `
      <tr>
        <td colspan="7">Не удалось загрузить клиентов.</td>
      </tr>
    `;
  }
}

function renderClientsPage() {
  const tableBody = document.getElementById("clients-table");
  if (!tableBody) return;

  const totalPages = Math.max(
    1,
    Math.ceil(filteredClients.length / ITEMS_PER_PAGE),
  );

  if (currentClientsPage > totalPages) {
    currentClientsPage = totalPages;
  }

  const startIndex = (currentClientsPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const pageItems = filteredClients.slice(startIndex, endIndex);

  tableBody.innerHTML = "";

  if (!pageItems.length) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="7">Клиенты не найдены.</td>
      </tr>
    `;
  } else {
    pageItems.forEach((client) => {
      const { statusText, statusClass } = getClientStatusMeta(client.status);
      const typeText = mapClientTypeToRu(client.type);

      const row = `
        <tr>
          <td>${client.id}</td>
          <td>${escapeHtml(client.name || "—")}</td>
          <td>${typeText}</td>
          <td>${escapeHtml(client.email || "—")}</td>
          <td><span class="badge ${statusClass}">${statusText}</span></td>
          <td>${formatDate(client.created_at)}</td>
          <td>
            <div class="table-actions">
              <button class="icon-button" type="button" title="Просмотр">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/>
                  <circle cx="12" cy="12" r="2"/>
                </svg>
              </button>
            </div>
          </td>
        </tr>
      `;

      tableBody.insertAdjacentHTML("beforeend", row);
    });
  }

  updatePagination({
    pageType: "clients",
    currentPage: currentClientsPage,
    totalItems: filteredClients.length,
  });
}

function getClientStatusMeta(status) {
  if (status === "inactive") {
    return {
      statusText: "Неактивен",
      statusClass: "badge-neutral",
    };
  }

  if (status === "blocked") {
    return {
      statusText: "Заблокирован",
      statusClass: "badge-error",
    };
  }

  return {
    statusText: "Активен",
    statusClass: "badge-success",
  };
}

function mapClientStatusToRu(status) {
  if (status === "inactive") return "Неактивен";
  if (status === "blocked") return "Заблокирован";
  return "Активен";
}

function mapClientTypeToRu(type) {
  if (type === "company") return "Компания";
  if (type === "person") return "Физ. лицо";
  return "—";
}

/* ---------------------------------
   ЗАЯВКИ
--------------------------------- */
let allApplications = [];
let filteredApplications = [];
let currentApplicationsPage = 1;

async function initApplicationsPage() {
  const tableBody = document.getElementById("applications-table");
  if (!tableBody) return;

  const searchInput = document.getElementById("app-search");
  const statusSelect = document.getElementById("app-status");
  const typeSelect = document.getElementById("app-type");
  const form = searchInput?.closest("form");

  renderPaginationControls({
    pageType: "applications",
    onPageChange: (page) => {
      currentApplicationsPage = page;
      renderApplicationsPage();
    },
  });

  await loadApplicationsData();

  const applyFilters = () => {
    const searchValue = (searchInput?.value || "").trim().toLowerCase();
    const statusValue = statusSelect?.value || "Все";
    const typeValue = typeSelect?.value || "Все";

    filteredApplications = allApplications.filter((app) => {
      const matchesSearch =
        !searchValue ||
        String(app.id).toLowerCase().includes(searchValue) ||
        String(app.client_name || "")
          .toLowerCase()
          .includes(searchValue) ||
        String(app.service_type || "")
          .toLowerCase()
          .includes(searchValue) ||
        String(app.amount || "")
          .toLowerCase()
          .includes(searchValue);

      const appStatus = mapApplicationStatusToRu(app.status);
      const matchesStatus = statusValue === "Все" || appStatus === statusValue;
      const matchesType =
        typeValue === "Все" || String(app.service_type || "") === typeValue;

      return matchesSearch && matchesStatus && matchesType;
    });

    currentApplicationsPage = 1;
    renderApplicationsPage();
    renderApplicationSummary();
  };

  searchInput?.addEventListener("input", applyFilters);
  statusSelect?.addEventListener("change", applyFilters);
  typeSelect?.addEventListener("change", applyFilters);
  form?.addEventListener("filters-reset", applyFilters);

  tableBody.addEventListener("click", (event) => {
    const target = event.target.closest("[data-action]");
    if (!target) return;

    const action = target.dataset.action;
    const id = target.dataset.id;

    if (action === "view" && id) {
      window.location.href = `application-details.html?id=${id}`;
      return;
    }

    if (action === "approve" && id) {
      updateApplicationStatusFromList(id, "approved");
      return;
    }

    if (action === "reject" && id) {
      updateApplicationStatusFromList(id, "rejected");
    }
  });
}

async function loadApplicationsData() {
  const tableBody = document.getElementById("applications-table");
  if (!tableBody) return;

  try {
    const response = await fetch("/api/applications");
    if (!response.ok) throw new Error("Не удалось получить заявки");

    allApplications = await response.json();
    filteredApplications = [...allApplications];
    currentApplicationsPage = 1;

    renderApplicationsPage();
    renderApplicationSummary();
  } catch (error) {
    console.error("Ошибка загрузки заявок:", error);
    tableBody.innerHTML = `
      <tr>
        <td colspan="7">Не удалось загрузить заявки.</td>
      </tr>
    `;
  }
}

async function updateApplicationStatusFromList(id, status) {
  try {
    const response = await fetch(`/api/applications/${id}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ status }),
    });

    if (!response.ok) {
      throw new Error("Не удалось обновить статус");
    }

    await loadApplicationsData();
  } catch (error) {
    console.error("Ошибка смены статуса в списке:", error);
    alert("Не удалось изменить статус заявки.");
  }
}

function renderApplicationsPage() {
  const tableBody = document.getElementById("applications-table");
  if (!tableBody) return;

  const totalPages = Math.max(
    1,
    Math.ceil(filteredApplications.length / ITEMS_PER_PAGE),
  );

  if (currentApplicationsPage > totalPages) {
    currentApplicationsPage = totalPages;
  }

  const startIndex = (currentApplicationsPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const pageItems = filteredApplications.slice(startIndex, endIndex);

  tableBody.innerHTML = "";

  if (!pageItems.length) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="7">Заявки не найдены.</td>
      </tr>
    `;
  } else {
    pageItems.forEach((app) => {
      const { statusText, statusClass } = getApplicationStatusMeta(app.status);

      const row = `
        <tr>
          <td>${app.id}</td>
          <td>${escapeHtml(app.client_name || "—")}</td>
          <td>${escapeHtml(app.service_type || "—")}</td>
          <td>${formatCurrency(app.amount)}</td>
          <td><span class="badge ${statusClass}">${statusText}</span></td>
          <td>${formatDate(app.created_at)}</td>
          <td>
            <div class="table-actions">
              <button class="icon-button" type="button" title="Просмотр" data-action="view" data-id="${app.id}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/>
                  <circle cx="12" cy="12" r="2"/>
                </svg>
              </button>
              <button class="icon-button" type="button" title="Одобрить" data-action="approve" data-id="${app.id}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <path d="m5 13 4 4L19 7"/>
                </svg>
              </button>
              <button class="icon-button" type="button" title="Отклонить" data-action="reject" data-id="${app.id}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <path d="M6 6l12 12M18 6 6 18"/>
                </svg>
              </button>
            </div>
          </td>
        </tr>
      `;

      tableBody.insertAdjacentHTML("beforeend", row);
    });
  }

  updatePagination({
    pageType: "applications",
    currentPage: currentApplicationsPage,
    totalItems: filteredApplications.length,
  });
}

function renderApplicationSummary() {
  const summaryCards = document.querySelectorAll(".summary-card");
  if (!summaryCards.length) return;

  const total = filteredApplications.length;
  const pending = filteredApplications.filter(
    (item) => item.status === "pending",
  ).length;
  const approved = filteredApplications.filter(
    (item) => item.status === "approved",
  ).length;
  const rejected = filteredApplications.filter(
    (item) => item.status === "rejected",
  ).length;

  const values = [total, pending, approved, rejected];

  summaryCards.forEach((card, index) => {
    const valueEl = card.querySelector("h3");
    if (valueEl) {
      valueEl.textContent = values[index];
    }
  });
}

function getApplicationStatusMeta(status) {
  if (status === "approved") {
    return {
      statusText: "Одобрено",
      statusClass: "badge-success",
    };
  }

  if (status === "rejected") {
    return {
      statusText: "Отклонено",
      statusClass: "badge-error",
    };
  }

  return {
    statusText: "В обработке",
    statusClass: "badge-warning",
  };
}

function mapApplicationStatusToRu(status) {
  if (status === "approved") return "Одобрено";
  if (status === "rejected") return "Отклонено";
  return "В обработке";
}

/* ---------------------------------
   ПАГИНАЦИЯ
--------------------------------- */
function renderPaginationControls({ pageType, onPageChange }) {
  const page = document.body.dataset.page;

  if (pageType === "clients" && page !== "clients") return;
  if (pageType === "applications" && page !== "applications") return;

  const pagination = document.querySelector(".pagination");
  if (!pagination) return;

  const groups = pagination.querySelectorAll(".pagination-group");
  if (groups.length < 3) return;

  groups[0].innerHTML = `
    <button class="page-btn" type="button" data-role="prev">← Назад</button>
  `;

  groups[1].innerHTML = `<div class="pagination-numbers"></div>`;

  groups[2].innerHTML = `
    <button class="page-btn" type="button" data-role="next">Вперёд →</button>
  `;

  pagination.addEventListener("click", (event) => {
    const button = event.target.closest(".page-btn");
    if (!button) return;

    const currentPage =
      pageType === "clients" ? currentClientsPage : currentApplicationsPage;

    if (button.dataset.role === "prev") {
      if (currentPage > 1) {
        onPageChange(currentPage - 1);
      }
      return;
    }

    if (button.dataset.role === "next") {
      const totalItems =
        pageType === "clients"
          ? filteredClients.length
          : filteredApplications.length;

      const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));

      if (currentPage < totalPages) {
        onPageChange(currentPage + 1);
      }
      return;
    }

    const pageNumber = Number(button.dataset.page);
    if (pageNumber) {
      onPageChange(pageNumber);
    }
  });
}

function updatePagination({ pageType, currentPage, totalItems }) {
  const page = document.body.dataset.page;

  if (pageType === "clients" && page !== "clients") return;
  if (pageType === "applications" && page !== "applications") return;

  const pagination = document.querySelector(".pagination");
  if (!pagination) return;

  const numbersWrap = pagination.querySelector(".pagination-numbers");
  const prevBtn = pagination.querySelector('[data-role="prev"]');
  const nextBtn = pagination.querySelector('[data-role="next"]');

  const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));

  if (numbersWrap) {
    numbersWrap.innerHTML = "";

    for (let i = 1; i <= totalPages; i += 1) {
      numbersWrap.insertAdjacentHTML(
        "beforeend",
        `
          <button class="page-btn ${i === currentPage ? "active" : ""}" type="button" data-page="${i}">
            ${i}
          </button>
        `,
      );
    }
  }

  if (prevBtn) prevBtn.disabled = currentPage === 1;
  if (nextBtn) nextBtn.disabled = currentPage === totalPages;
}

/* ---------------------------------
   ВСПОМОГАТЕЛЬНЫЕ
--------------------------------- */
function setText(id, value) {
  const element = document.getElementById(id);
  if (element) {
    element.textContent = value;
  }
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("ru-RU");
}

function formatCurrency(value) {
  const number = Number(value);
  if (Number.isNaN(number)) return "—";

  return `${number.toLocaleString("ru-RU")} ₽`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
