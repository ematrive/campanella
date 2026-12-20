//! A small linear model over integer variables (0/1 for most), independent of the solver: the
//! formulation (`formulate.rs`) writes it once and each engine (`engines/`) translates it.
use std::time::Duration;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct Var(pub u32);

#[derive(Debug, Clone)]
pub struct Linear {
    pub terms: Vec<(i64, Var)>,
    pub lo: Option<i64>,
    pub hi: Option<i64>,
}

#[derive(Debug, Clone, Default)]
pub struct Model {
    pub bounds: Vec<(i64, i64)>,
    pub constraints: Vec<Linear>,
    pub objective: Vec<(i64, Var)>,
    /// A known solution to start the search from (only CP-SAT uses it).
    pub hint: Vec<(Var, i64)>,
}

impl Model {
    pub fn int(&mut self, lo: i64, hi: i64) -> Var {
        self.bounds.push((lo, hi));
        Var(self.bounds.len() as u32 - 1)
    }
    pub fn bool(&mut self) -> Var {
        self.int(0, 1)
    }
    /// `lo <= sum <= hi`
    pub fn add(&mut self, terms: Vec<(i64, Var)>, lo: Option<i64>, hi: Option<i64>) {
        if !terms.is_empty() {
            self.constraints.push(Linear { terms, lo, hi });
        }
    }
    pub fn le(&mut self, terms: Vec<(i64, Var)>, hi: i64) {
        self.add(terms, None, Some(hi));
    }
    pub fn eq(&mut self, terms: Vec<(i64, Var)>, v: i64) {
        self.add(terms, Some(v), Some(v));
    }
    pub fn minimise(&mut self, coef: i64, v: Var) {
        if coef != 0 {
            self.objective.push((coef, v));
        }
    }
    pub fn fix(&mut self, v: Var, value: i64) {
        self.bounds[v.0 as usize] = (value, value);
    }
    pub fn value(&self, values: &[i64]) -> i64 {
        self.objective.iter().map(|(c, v)| c * values[v.0 as usize]).sum()
    }
}

/// A solver able to minimise a [`Model`].
pub trait Engine {
    fn name(&self) -> &'static str;
    /// The best values found within the time limit, or `None` if none was found.
    fn solve(&self, model: &Model, limit: Duration, seed: u64) -> Option<Vec<i64>>;
}
