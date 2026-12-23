import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  getAuth,
  createUserWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { ensureUserProfile } from "../api";
import OAuth from "../components/OAuth";
import { ReactComponent as ArrowRightIcon } from "../assets/svg/keyboardArrowRightIcon.svg";
import visibilityIcon from "../assets/svg/visibilityIcon.svg";

function SignUp() {
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });

  const { name, email, password } = formData;

  const navigate = useNavigate();

  const onChange = (e) => {
    setFormData((prevState) => ({
      ...prevState,
      [e.target.id]: e.target.value, // podle id se funkce přepne buď na email nebo password a takto můžeme připsat do formData další věci a používat to stejně dokud v inputu bude id, které určí type inputu a tím pádem se bude ukládat do formData
    }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();

    try {
      const auth = getAuth(); // from firebase docs authentication/Sign up new users

      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      await updateProfile(auth.currentUser, {
        displayName: name,
      });

      // Create the profile document (name, email, uid) in MongoDB
      await ensureUserProfile(name);

      navigate("/");
    } catch (error) {
      const messages = {
        "auth/email-already-in-use":
          "This email is already registered. Try signing in (or use Google).",
        "auth/weak-password": "Password must have at least 6 characters.",
        "auth/invalid-email": "Please enter a valid email address.",
      };
      toast.error(messages[error.code] || "Something went wrong with registration");
    }
  };

  return (
    <>
      <div className="pageContainer">
        <div className="signCard">
          <header>
            <p className="pageHeader">Welcome Back!</p>
          </header>

          <main>
            <form onSubmit={onSubmit}>
              <input
                type="text"
                className="nameInput"
                placeholder="Name"
                id="name"
                value={name}
                onChange={onChange}
              />

              <input
                type="email"
                className="emailInput"
                placeholder="Email"
                id="email"
                value={email}
                onChange={onChange}
              />

              <div className="passwordInputDiv">
                <input
                  type={showPassword ? "text" : "password"}
                  className="passwordInput"
                  placeholder="Password"
                  id="password"
                  value={password}
                  onChange={onChange}
                />
                <img
                  src={visibilityIcon}
                  alt="show password"
                  className="showPassword"
                  onClick={() => setShowPassword((prevState) => !prevState)}
                />
              </div>

              <Link to="/forgot-password" className="forgotPasswordLink">
                Forgot Password
              </Link>

              <div className="signUpBar">
                <p className="signUpText">Sign Up</p>
                <button className="signUpButton">
                  <ArrowRightIcon fill="#ffffff" width="34px" height="34px" />
                </button>
              </div>
            </form>

            <OAuth />

            <Link to="/sign-in" className="registerLink">
              Sign In Instead
            </Link>
          </main>
        </div>
      </div>
    </>
  );
}

export default SignUp;
