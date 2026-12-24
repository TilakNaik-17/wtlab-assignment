<?php
declare(strict_types=1);

function cleanInput(string $value): string
{
    return htmlspecialchars(trim($value), ENT_QUOTES, 'UTF-8');
}

function getPostField(string $key): string
{
    return isset($_POST[$key]) && is_string($_POST[$key]) ? cleanInput($_POST[$key]) : '';
}

$isPost = ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';
$errors = [];

if ($isPost) {
    $fullName      = getPostField('fullName');
    $guardianName  = getPostField('guardianName');
    $dob           = getPostField('dob');
    $gender        = getPostField('gender');
    $email         = getPostField('email');
    $phone         = getPostField('phone');
    $address       = getPostField('address');
    $city          = getPostField('city');
    $state         = getPostField('state');
    $pincode       = getPostField('pincode');
    $course        = getPostField('course');
    $qualification = getPostField('qualification');
    $institution   = getPostField('institution');
    $score         = getPostField('score');
    $passingYear   = getPostField('passingYear');
    $studyMode     = getPostField('studyMode');
    $sop           = getPostField('sop');
    $declaration   = getPostField('declaration');

    $skillsRaw = isset($_POST['skills']) && is_array($_POST['skills']) ? $_POST['skills'] : [];
    $skills = [];
    foreach ($skillsRaw as $skill) {
        if (is_string($skill) && trim($skill) !== '') {
            $skills[] = cleanInput($skill);
        }
    }

    // Server-side validation
    if (strlen($fullName) < 2) {
        $errors[] = 'Full Name is required (minimum 2 characters).';
    }
    if (strlen($guardianName) < 2) {
        $errors[] = "Father's / Guardian's Name is required.";
    }
    if ($dob === '') {
        $errors[] = 'Date of Birth is required.';
    }
    if ($gender === '') {
        $errors[] = 'Gender selection is required.';
    }
    if (!filter_var($_POST['email'] ?? '', FILTER_VALIDATE_EMAIL)) {
        $errors[] = 'A valid Email Address is required.';
    }
    if (!preg_match('/^[6-9]\d{9}$/', trim($_POST['phone'] ?? ''))) {
        $errors[] = 'A valid 10-digit Mobile Number is required.';
    }
    if (strlen($address) < 10) {
        $errors[] = 'Complete Residential Address is required.';
    }
    if ($city === '' || $state === '') {
        $errors[] = 'City and State are required.';
    }
    if (!preg_match('/^\d{6}$/', trim($_POST['pincode'] ?? ''))) {
        $errors[] = 'A valid 6-digit PIN Code is required.';
    }
    if ($course === '' || $qualification === '' || $institution === '') {
        $errors[] = 'Program, Qualification, and Institution Name are required.';
    }
    if ($score === '' || !is_numeric($_POST['score'] ?? '')) {
        $errors[] = 'Valid Percentage / CGPA is required.';
    }
    if ($passingYear === '' || !is_numeric($_POST['passingYear'] ?? '')) {
        $errors[] = 'Valid Year of Passing is required.';
    }
    if ($studyMode === '') {
        $errors[] = 'Preferred Learning Mode is required.';
    }
    if ($declaration === '') {
        $errors[] = 'You must accept the declaration.';
    }

    $applicationId = 'APP-' . date('Y') . '-' . strtoupper(substr(md5(uniqid((string) mt_rand(), true)), 0, 6));
    $submittedAt   = date('d M Y, h:i A');
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Application Submission Status</title>
  <link rel="stylesheet" href="css/style.css" />
</head>
<body>
  <div class="app-wrapper">
    <header class="page-header">
      <span class="badge">Web Technology Lab &bull; Assignment 2</span>
      <h1>Application Registration Summary</h1>
      <p>Server-side processed registration receipt generated with PHP.</p>
    </header>

    <main class="card">
      <?php if (!$isPost): ?>
        <div class="status-banner error">
          <div>
            <strong>No Form Submission Detected</strong>
            <p>Please fill out and submit the online registration form first.</p>
          </div>
        </div>
        <div class="form-actions">
          <a href="index.html" class="btn btn-primary">Go to Registration Form</a>
        </div>

      <?php elseif (!empty($errors)): ?>
        <div class="status-banner error">
          <div>
            <strong>Submission Failed &mdash; Please Correct the Following Errors:</strong>
            <ul class="error-list">
              <?php foreach ($errors as $error): ?>
                <li><?= $error ?></li>
              <?php endforeach; ?>
            </ul>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" onclick="history.back()" class="btn btn-secondary">&larr; Back to Form</button>
          <a href="index.html" class="btn btn-primary">Start Fresh</a>
        </div>

      <?php else: ?>
        <div class="status-banner success">
          <div>
            <strong>Application Submitted Successfully!</strong>
            <p>Submitted on <?= cleanInput($submittedAt) ?></p>
          </div>
          <div class="ref-pill">Ref ID: <?= cleanInput($applicationId) ?></div>
        </div>

        <section class="output-section">
          <h2>1. Applicant Personal Details</h2>
          <table class="summary-table">
            <tbody>
              <tr>
                <th>Full Name</th>
                <td><?= $fullName ?></td>
              </tr>
              <tr>
                <th>Father's / Guardian's Name</th>
                <td><?= $guardianName ?></td>
              </tr>
              <tr>
                <th>Date of Birth</th>
                <td><?= $dob ?></td>
              </tr>
              <tr>
                <th>Gender</th>
                <td><?= $gender ?></td>
              </tr>
              <tr>
                <th>Email Address</th>
                <td><?= $email ?></td>
              </tr>
              <tr>
                <th>Mobile Number</th>
                <td><?= $phone ?></td>
              </tr>
              <tr>
                <th>Address</th>
                <td><?= nl2br($address) ?><br /><?= $city ?>, <?= $state ?> &ndash; <?= $pincode ?></td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="output-section">
          <h2>2. Academic &amp; Program Information</h2>
          <table class="summary-table">
            <tbody>
              <tr>
                <th>Program Applied For</th>
                <td><strong><?= $course ?></strong></td>
              </tr>
              <tr>
                <th>Preferred Learning Mode</th>
                <td><?= $studyMode ?></td>
              </tr>
              <tr>
                <th>Highest Qualification</th>
                <td><?= $qualification ?></td>
              </tr>
              <tr>
                <th>College / Institution</th>
                <td><?= $institution ?></td>
              </tr>
              <tr>
                <th>Percentage / CGPA</th>
                <td><?= $score ?></td>
              </tr>
              <tr>
                <th>Year of Passing</th>
                <td><?= $passingYear ?></td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="output-section">
          <h2>3. Skills &amp; Statement of Purpose</h2>
          <table class="summary-table">
            <tbody>
              <tr>
                <th>Known Technologies</th>
                <td>
                  <?php if (!empty($skills)): ?>
                    <div class="tag-list">
                      <?php foreach ($skills as $skill): ?>
                        <span class="skill-tag"><?= $skill ?></span>
                      <?php endforeach; ?>
                    </div>
                  <?php else: ?>
                    <span>None selected</span>
                  <?php endif; ?>
                </td>
              </tr>
              <tr>
                <th>Statement of Purpose</th>
                <td><?= $sop !== '' ? nl2br($sop) : 'Not provided' ?></td>
              </tr>
              <tr>
                <th>Declaration</th>
                <td>Confirmed &amp; Accepted by Applicant</td>
              </tr>
            </tbody>
          </table>
        </section>

        <div class="form-actions no-print">
          <a href="index.html" class="btn btn-secondary">Submit Another Application</a>
          <button type="button" onclick="window.print()" class="btn btn-success">Print Confirmation Slip</button>
        </div>
      <?php endif; ?>
    </main>
  </div>
</body>
</html>
