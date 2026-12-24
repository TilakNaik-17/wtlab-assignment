$(function () {
  // 1. Restore theme preference from localStorage
  const savedTheme = localStorage.getItem("portfolio_theme");
  if (savedTheme === "dark") {
    $("body").addClass("dark-theme");
    $("#themeToggle").text("Light Mode");
  }

  // 2. Toggle Dark / Light theme
  $("#themeToggle").on("click", function () {
    $("body").toggleClass("dark-theme");
    const isDark = $("body").hasClass("dark-theme");
    localStorage.setItem("portfolio_theme", isDark ? "dark" : "light");
    $(this).text(isDark ? "Light Mode" : "Dark Mode");
  });

  // 3. Mobile navigation drawer toggle
  $("#menuToggle").on("click", function () {
    $("#navLinks").toggleClass("open");
  });

  // 4. Current year in footer
  const yearEl = document.getElementById("currentYear");
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  // 5. Dynamic Age calculation on Bio-Data page (from DOB 2004-08-15)
  const ageEl = document.getElementById("calculatedAge");
  if (ageEl) {
    const dob = new Date(ageEl.dataset.dob || "2004-08-15");
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    ageEl.textContent = age + " Years";
  }

  // 6. Skill category filter on Resume page
  $(".filter-btn").on("click", function () {
    const category = $(this).data("filter");
    $(".filter-btn").removeClass("active");
    $(this).addClass("active");

    if (category === "all") {
      $(".skill-item").stop(true, true).fadeIn(200);
    } else {
      $(".skill-item").hide();
      $('.skill-item[data-category="' + category + '"]').stop(true, true).fadeIn(200);
    }
  });

  // 7. Project details accordion toggle on Resume page
  $(".project-toggle").on("click", function () {
    const $details = $(this).siblings(".project-details");
    const isVisible = $details.is(":visible");
    $details.slideToggle(200);
    $(this).text(isVisible ? "Show Project Details +" : "Hide Project Details -");
  });

  // 8. Expand / Collapse all Bio-Data sections
  $("#toggleAllSections").on("click", function () {
    const $bodies = $(".biodata-section-body");
    const anyHidden = $bodies.filter(":hidden").length > 0;
    if (anyHidden) {
      $bodies.slideDown(200);
      $(this).text("Collapse All Sections");
    } else {
      $bodies.slideUp(200);
      $(this).text("Expand All Sections");
    }
  });

  // 9. Print / Save as PDF button
  $("#printPageBtn").on("click", function () {
    window.print();
  });

  // 10. Back-to-top button visibility & smooth scroll
  $(window).on("scroll", function () {
    if ($(this).scrollTop() > 240) {
      $("#backToTop").fadeIn(180);
    } else {
      $("#backToTop").fadeOut(180);
    }
  });

  $("#backToTop").on("click", function () {
    $("html, body").animate({ scrollTop: 0 }, 350);
  });
});
