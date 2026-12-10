import { Router } from "express";
import { validateBody } from "../../middleware/validate.middleware";
import { login, signup } from "./auth.controller";
import { loginSchema, signupSchema } from "./auth.validation";

const router = Router();

router.post("/signup", validateBody(signupSchema), signup);
router.post("/login", validateBody(loginSchema), login);

export default router;
