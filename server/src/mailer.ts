export async function sendVerificationEmail(
  email: string,
  verificationCode: string
) {
  console.log("--------------------------------");
  console.log("EMAIL VERIFICATION");
  console.log(`To: ${email}`);
  console.log(`Your verification code is: ${verificationCode}`);
  console.log("--------------------------------");
}

