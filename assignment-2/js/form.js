$(function () {
  const $form = $("#registrationForm");
  if ($form.length === 0) {
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const phoneRegex = /^[6-9]\d{9}$/;
  const pinRegex = /^\d{6}$/;

  function setError($el, msg) {
    const fieldName = $el.attr("name");
    const $group = $el.closest(".form-group");
    $el.removeClass("is-valid").addClass("is-invalid");
    $group.find('.error-msg[data-for="' + fieldName + '"]').text(msg);
  }

  function setValid($el) {
    const fieldName = $el.attr("name");
    const $group = $el.closest(".form-group");
    $el.removeClass("is-invalid").addClass("is-valid");
    $group.find('.error-msg[data-for="' + fieldName + '"]').text("");
  }

  function validateField($el) {
    const name = $el.attr("name");
    const val = $.trim($el.val() || "");

    if (name === "fullName" || name === "guardianName" || name === "institution" || name === "city" || name === "state") {
      if (val.length < 2) {
        setError($el, "Please enter at least 2 characters.");
        return false;
      }
      setValid($el);
      return true;
    }

    if (name === "email") {
      if (!emailRegex.test(val)) {
        setError($el, "Please enter a valid email address.");
        return false;
      }
      setValid($el);
      return true;
    }

    if (name === "phone") {
      if (!phoneRegex.test(val)) {
        setError($el, "Enter a valid 10-digit mobile number.");
        return false;
      }
      setValid($el);
      return true;
    }

    if (name === "dob") {
      if (!val) {
        setError($el, "Please select your date of birth.");
        return false;
      }
      const dobDate = new Date(val);
      const today = new Date();
      if (dobDate >= today) {
        setError($el, "Date of birth must be in the past.");
        return false;
      }
      setValid($el);
      return true;
    }

    if (name === "address") {
      if (val.length < 10) {
        setError($el, "Please enter a complete address (min 10 characters).");
        return false;
      }
      setValid($el);
      return true;
    }

    if (name === "pincode") {
      if (!pinRegex.test(val)) {
        setError($el, "Enter a valid 6-digit PIN code.");
        return false;
      }
      setValid($el);
      return true;
    }

    if (name === "course" || name === "qualification") {
      if (!val) {
        setError($el, "Please select an option.");
        return false;
      }
      setValid($el);
      return true;
    }

    if (name === "score") {
      const num = parseFloat(val);
      if (isNaN(num) || num <= 0 || num > 100) {
        setError($el, "Enter a valid percentage (0-100) or CGPA.");
        return false;
      }
      setValid($el);
      return true;
    }

    if (name === "passingYear") {
      const yr = parseInt(val, 10);
      if (isNaN(yr) || yr < 1990 || yr > 2032) {
        setError($el, "Enter a valid year between 1990 and 2032.");
        return false;
      }
      setValid($el);
      return true;
    }

    return true;
  }

  function validateRadio(groupName, errorMsg) {
    const checked = $('input[name="' + groupName + '"]:checked').length > 0;
    const $err = $('.error-msg[data-for="' + groupName + '"]');
    if (!checked) {
      $err.text(errorMsg);
      return false;
    }
    $err.text("");
    return true;
  }

  function updateCompletionProgress() {
    const requiredTextIds = [
      "fullName", "guardianName", "dob", "email", "phone",
      "address", "city", "state", "pincode",
      "course", "qualification", "institution", "score", "passingYear"
    ];

    let filled = 0;
    const total = requiredTextIds.length + 3; // + gender, mode, declaration

    requiredTextIds.forEach(function (id) {
      if ($.trim($("#" + id).val() || "").length > 0) {
        filled++;
      }
    });

    if ($('input[name="gender"]:checked').length > 0) filled++;
    if ($('input[name="studyMode"]:checked').length > 0) filled++;
    if ($("#declaration").is(":checked")) filled++;

    const percent = Math.round((filled / total) * 100);
    $("#formProgressBar").css("width", percent + "%");
    $("#formProgressText").text(percent + "% Completed");
  }

  // Live character counter for Statement of Purpose
  $("#sop").on("input", function () {
    const len = $(this).val().length;
    $("#sopCount").text(len + " / 500 characters");
  });

  // Live validation & progress update
  $form.find("input, select, textarea").on("blur change input", function () {
    const type = $(this).attr("type");
    if (type !== "radio" && type !== "checkbox" && $(this).attr("id") !== "sop") {
      if ($(this).val() !== "" || $(this).hasClass("is-invalid")) {
        validateField($(this));
      }
    }
    if (type === "radio") {
      const rName = $(this).attr("name");
      $('.error-msg[data-for="' + rName + '"]').text("");
    }
    if ($(this).attr("id") === "declaration" && $(this).is(":checked")) {
      $('.error-msg[data-for="declaration"]').text("");
    }
    updateCompletionProgress();
  });

  // Form submit validation
  $form.on("submit", function (e) {
    let allValid = true;
    const fieldsToValidate = [
      "#fullName", "#guardianName", "#dob", "#email", "#phone",
      "#address", "#city", "#state", "#pincode",
      "#course", "#qualification", "#institution", "#score", "#passingYear"
    ];

    fieldsToValidate.forEach(function (selector) {
      if (!validateField($(selector))) {
        allValid = false;
      }
    });

    if (!validateRadio("gender", "Please select your gender.")) {
      allValid = false;
    }

    if (!validateRadio("studyMode", "Please choose a preferred learning mode.")) {
      allValid = false;
    }

    if (!$("#declaration").is(":checked")) {
      $('.error-msg[data-for="declaration"]').text("You must accept the declaration before submitting.");
      allValid = false;
    } else {
      $('.error-msg[data-for="declaration"]').text("");
    }

    if (!allValid) {
      e.preventDefault();
      const $firstError = $(".is-invalid, .error-msg:not(:empty)").first();
      if ($firstError.length) {
        $("html, body").animate(
          { scrollTop: Math.max(0, $firstError.offset().top - 90) },
          300
        );
      }
    }
  });

  // Reset button clears validation states and progress
  $("#resetBtn").on("click", function () {
    setTimeout(function () {
      $form.find("input, select, textarea").removeClass("is-invalid is-valid");
      $form.find(".error-msg").text("");
      $("#sopCount").text("0 / 500 characters");
      updateCompletionProgress();
    }, 10);
  });

  updateCompletionProgress();
});
